// costguard — protecciones de coste a nivel de aplicación para Cloudflare Workers.
//
// Cloudflare no ofrece un tope de gasto duro en el plan de pago: estas barreras cortan en el propio Worker.
// Qué garantiza y qué no:
//   · Límites por petición (escrituras, filas por sentencia, tamaño de batch): exactos.
//   · Ventana por isolate (escrituras/minuto) + circuit breaker: exactos dentro de cada isolate, no globales.
//   · Límite global: delega en el binding nativo de Rate Limiting (`ratelimits` en wrangler), sin coste de almacenamiento.
//   · Kill switch: variable/secreto COSTGUARD_KILL (lo activa el monitor de devos o `wrangler secret put`) y,
//     opcionalmente, una clave KV consultada como mucho una vez por `ttl` segundos por isolate.
//
// Uso:
//   const guard = createGuard(env, { project: 'mi-app', rateLimiter: env.WRITE_LIMITER });
//   const db = guard.d1(env.DB);            // misma API que D1; las escrituras pasan por el guard
//   await guard.idempotent(db, `stripe:${event.id}`, () => procesar(event));

export class CostGuardError extends Error {
  constructor(code, message, status = 429) { super(message); this.name = 'CostGuardError'; this.code = code; this.status = status; }
  toResponse() { return new Response(JSON.stringify({ error: this.code, message: this.message }), { status: this.status, headers: { 'content-type': 'application/json', 'retry-after': '60' } }); }
}

export const DEFAULTS = {
  writesPerRequest: 50,       // operaciones de escritura por petición/invocación
  rowsPerBatch: 100,          // sentencias por db.batch()
  writesPerMinute: 600,       // por isolate; al superarse abre el circuito
  breakerCooldownMs: 60_000,
  bytesPerWrite: 1_000_000,   // KV/R2/DO: tamaño máximo por valor
  mode: 'enforce',            // 'enforce' | 'report' (solo cuenta y avisa)
};

// Estado por isolate (compartido entre peticiones del mismo isolate).
const iso = { windowStart: 0, writes: 0, openUntil: 0, kvKill: { at: 0, value: false }, breakers: new Map() };
export function _resetIsolateState() { iso.windowStart = 0; iso.writes = 0; iso.openUntil = 0; iso.kvKill = { at: 0, value: false }; iso.breakers.clear(); }

const WRITE_SQL = /^\s*(?:with\b[\s\S]*?\)\s*)?(insert|update|delete|replace|create|drop|alter|vacuum|reindex)\b/i;
export const isWriteSql = (sql) => WRITE_SQL.test(String(sql).replace(/^\s*(--[^\n]*\n|\/\*[\s\S]*?\*\/)\s*/g, ''));
const truthy = (v) => v === true || v === 1 || /^(1|true|on|yes|writes|all)$/i.test(String(v ?? ''));

export function createGuard(env = {}, options = {}) {
  const o = { ...DEFAULTS, ...options, ...(options.limits || {}) };
  const now = options.now || (() => Date.now());
  const req = { writes: 0 };
  const stats = { writes: 0, blocked: 0 };
  const report = (code, message, extra = {}) => {
    stats.blocked++;
    try { console.warn(JSON.stringify({ costguard: code, project: o.project || null, message, ...extra })); } catch { /* sin consola */ }
    try { o.onTrip?.({ code, message, ...extra }); } catch { /* el aviso no debe romper la petición */ }
    if (o.mode === 'enforce') throw new CostGuardError(code, message, code === 'kill_switch' || code === 'circuit_open' ? 503 : 429);
  };

  async function killed() {
    if (truthy(env[o.killVar || 'COSTGUARD_KILL'])) return true;
    const k = o.killSwitch;
    if (k?.kv) {
      const ttl = (k.ttl ?? 60) * 1000;
      if (now() - iso.kvKill.at > ttl) { iso.kvKill = { at: now(), value: truthy(await k.kv.get(k.key || 'costguard:kill').catch(() => null)) }; }
      return iso.kvKill.value;
    }
    return false;
  }

  /** Contabiliza `n` escrituras y lanza si se supera algún límite. Llamar ANTES de escribir. */
  async function charge(n = 1, kind = 'write') {
    if (await killed()) return report('kill_switch', 'Escrituras desactivadas por el interruptor de emergencia');
    const t = now();
    if (t < iso.openUntil) return report('circuit_open', 'Circuito abierto por exceso de escrituras; reintenta más tarde', { until: iso.openUntil });
    if (t - iso.windowStart >= 60_000) { iso.windowStart = t; iso.writes = 0; }
    if (req.writes + n > o.writesPerRequest) return report('request_quota', `Límite de ${o.writesPerRequest} escrituras por petición superado`, { kind, attempted: req.writes + n });
    if (iso.writes + n > o.writesPerMinute) { iso.openUntil = t + o.breakerCooldownMs; return report('rate_quota', `Más de ${o.writesPerMinute} escrituras/min en este isolate; circuito abierto`, { kind }); }
    if (o.rateLimiter) {
      const { success } = await o.rateLimiter.limit({ key: o.rateKey || o.project || 'costguard' });
      if (!success) return report('global_rate', 'Límite global de escrituras superado', { kind });
    }
    req.writes += n; iso.writes += n; stats.writes += n;
  }
  const checkSize = (value, kind) => {
    const size = typeof value === 'string' ? value.length : value?.byteLength ?? value?.size ?? 0;
    if (size > o.bytesPerWrite) report('value_too_large', `Valor de ${size} bytes supera el máximo de ${o.bytesPerWrite}`, { kind });
  };

  function wrapStatement(stmt, sql) {
    const write = isWriteSql(sql);
    return new Proxy(stmt, {
      get(target, prop) {
        const v = target[prop];
        if (prop === '__costguard') return { write, raw: target };
        if (prop === 'bind') return (...a) => wrapStatement(target.bind(...a), sql);
        if (write && ['run', 'all', 'first', 'raw'].includes(prop)) return async (...a) => { await charge(1, 'd1'); return target[prop](...a); };
        return typeof v === 'function' ? v.bind(target) : v;
      },
    });
  }

  return {
    stats, charge, killed,
    /** D1: envuelve prepare/batch/exec. Las lecturas no se limitan aquí. */
    d1(db) {
      return new Proxy(db, {
        get(target, prop) {
          if (prop === 'prepare') return (sql) => wrapStatement(target.prepare(sql), sql);
          if (prop === 'batch') return async (stmts) => {
            if (stmts.length > o.rowsPerBatch) report('batch_too_large', `Batch de ${stmts.length} sentencias supera el máximo de ${o.rowsPerBatch}`);
            const writes = stmts.filter((s) => s.__costguard?.write ?? true).length;
            if (writes) await charge(writes, 'd1.batch');
            return target.batch(stmts.map((s) => s.__costguard?.raw ?? s));
          };
          if (prop === 'exec') return async (sql) => { const n = String(sql).split(';').filter((s) => isWriteSql(s)).length; if (n) await charge(n, 'd1.exec'); return target.exec(sql); };
          const v = target[prop]; return typeof v === 'function' ? v.bind(target) : v;
        },
      });
    },
    /** KV, R2 y almacenamiento de Durable Objects: put/delete (y variantes) cuentan como escritura. */
    store(ns, kind = 'kv') {
      const W = new Set(['put', 'delete', 'deleteAll', 'setAlarm', 'createMultipartUpload', 'send', 'sendBatch']);
      return new Proxy(ns, {
        get(target, prop) {
          const v = target[prop];
          if (!W.has(prop) || typeof v !== 'function') return typeof v === 'function' ? v.bind(target) : v;
          return async (...a) => {
            const n = prop === 'sendBatch' ? a[0]?.length || 1 : prop === 'put' && a[0] && typeof a[0] === 'object' && !a[0].byteLength ? Object.keys(a[0]).length : Array.isArray(a[0]) ? a[0].length : 1;
            if (prop === 'put' && a.length > 1) checkSize(a[1], kind);
            await charge(n, `${kind}.${prop}`);
            return v.apply(target, a);
          };
        },
      });
    },
    kv(ns) { return this.store(ns, 'kv'); },
    r2(bucket) { return this.store(bucket, 'r2'); },
    storage(s) { return this.store(s, 'do'); },
    queue(q) { return this.store(q, 'queue'); },

    /**
     * Idempotencia sobre D1: ejecuta `fn` como mucho una vez por clave.
     * Requiere: CREATE TABLE IF NOT EXISTS costguard_idempotency (key TEXT PRIMARY KEY, created_at INTEGER NOT NULL);
     */
    async idempotent(db, key, fn) {
      const r = await db.prepare('INSERT OR IGNORE INTO costguard_idempotency (key, created_at) VALUES (?, ?)').bind(key, now()).run();
      if (!(r.meta?.changes > 0)) return { duplicate: true };
      try { return { duplicate: false, value: await fn() }; }
      catch (e) { await db.prepare('DELETE FROM costguard_idempotency WHERE key = ?').bind(key).run().catch(() => {}); throw e; }
    },

    /** Reintentos acotados con backoff exponencial y jitter. Nunca reintenta errores de costguard. */
    async retry(fn, { max = 3, baseMs = 200, maxMs = 5000, retryIf = () => true } = {}) {
      let last;
      for (let i = 0; i < Math.min(max, 6); i++) {
        try { return await fn(i); } catch (e) {
          last = e; if (e instanceof CostGuardError || !retryIf(e) || i === max - 1) break;
          await new Promise((r) => setTimeout(r, Math.min(maxMs, baseMs * 2 ** i) * (0.5 + Math.random() / 2)));
        }
      }
      throw last;
    },

    /** Circuit breaker genérico por nombre (APIs externas, colas…): abre tras `threshold` fallos seguidos. */
    async breaker(name, fn, { threshold = 5, cooldownMs = 30_000 } = {}) {
      const b = iso.breakers.get(name) || { fails: 0, openUntil: 0 }; iso.breakers.set(name, b);
      if (now() < b.openUntil) return report('breaker_open', `Circuito "${name}" abierto`);
      try { const v = await fn(); b.fails = 0; return v; }
      catch (e) { if (++b.fails >= threshold) { b.openUntil = now() + cooldownMs; b.fails = 0; } throw e; }
    },

    /** Envuelve un handler fetch: convierte los cortes del guard en respuestas 429/503 limpias. */
    handle(handler) {
      return async (...a) => { try { return await handler(...a); } catch (e) { if (e instanceof CostGuardError) return e.toResponse(); throw e; } };
    },
  };
}
