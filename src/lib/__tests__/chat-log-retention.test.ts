import { describe, expect, it, beforeEach, vi } from 'vitest';
import { _resetIsolateState } from '../costguard';

vi.mock('@opennextjs/cloudflare', () => ({ getCloudflareContext: () => ({ env: {} }) }));

const { purgeOldChats, RETENTION_DAYS, PURGE_BATCH, PURGE_MAX_BATCHES } = await import('../chat-log');

const DAY = 86_400_000;
const NOW = Date.parse('2026-12-16T03:00:00.000Z');

/** A D1 stand-in with `old` purgeable rows and a real-ish idempotency table. */
function fakeD1(old: number, { failOnDelete = 0 } = {}) {
  const state = { old, keys: new Set<string>(), deletes: [] as unknown[][] };
  const statement = (sql: string, args: unknown[] = []) => ({
    bind: (...a: unknown[]) => statement(sql, a),
    run: async () => {
      if (/^INSERT OR IGNORE INTO costguard_idempotency/.test(sql)) {
        const fresh = !state.keys.has(String(args[0]));
        state.keys.add(String(args[0]));
        return { meta: { changes: fresh ? 1 : 0 } };
      }
      if (/^DELETE FROM costguard_idempotency/.test(sql)) {
        state.keys.delete(String(args[0]));
        return { meta: { changes: 1 } };
      }
      if (/^DELETE FROM chat_log/.test(sql)) {
        state.deletes.push(args);
        if (state.deletes.length === failOnDelete) throw new Error('D1_ERROR: network');
        const n = Math.min(state.old, Number(args[1]));
        state.old -= n;
        return { meta: { changes: n } };
      }
      throw new Error(`unexpected SQL: ${sql}`);
    },
  });
  return { state, prepare: (sql: string) => statement(sql) };
}

const run = (env: Record<string, unknown>) => purgeOldChats(env, { now: () => NOW });

describe('chat_log retention', () => {
  beforeEach(() => _resetIsolateState());

  it('deletes rows older than the retention window, at most 100 per statement', async () => {
    const db = fakeD1(250);
    const result = await run({ CHAT_DB: db });

    expect(result).toEqual({ duplicate: false, deleted: 250, more: false });
    expect(db.state.deletes).toHaveLength(3);
    const cutoff = new Date(NOW - RETENTION_DAYS * DAY).toISOString();
    for (const [since, limit] of db.state.deletes) {
      expect(since).toBe(cutoff);
      expect(limit).toBe(PURGE_BATCH);
    }
    expect(PURGE_BATCH).toBeLessThanOrEqual(100);
  });

  it('caps the work per run and leaves the rest for the next one', async () => {
    const db = fakeD1(PURGE_BATCH * PURGE_MAX_BATCHES + 500);
    const result = await run({ CHAT_DB: db });

    expect(result).toEqual({ duplicate: false, deleted: PURGE_BATCH * PURGE_MAX_BATCHES, more: true });
    expect(db.state.deletes).toHaveLength(PURGE_MAX_BATCHES);
    expect(db.state.old).toBe(500);
  });

  it('keeps up with the daily question cap', () => {
    // route.js allows 800 questions a day; one run must be able to purge a full day.
    expect(PURGE_BATCH * PURGE_MAX_BATCHES).toBeGreaterThanOrEqual(800);
  });

  it('runs once per day: a repeated trigger does nothing', async () => {
    const db = fakeD1(50);
    await run({ CHAT_DB: db });
    db.state.old = 50;

    await expect(run({ CHAT_DB: db })).resolves.toEqual({ duplicate: true });
    expect(db.state.deletes).toHaveLength(1);
    expect([...db.state.keys]).toEqual(['chat_log:purge:2026-12-16']);
  });

  it('charges every statement to costguard and the global limiter', async () => {
    const db = fakeD1(150);
    const limit = vi.fn(async () => ({ success: true }));
    await run({ CHAT_DB: db, WRITE_LIMITER: { limit } });

    // idempotency key + 2 deletes
    expect(limit).toHaveBeenCalledTimes(3);
  });

  it('deletes nothing with the kill switch on', async () => {
    const db = fakeD1(150);
    await expect(run({ CHAT_DB: db, COSTGUARD_KILL: '1' })).rejects.toMatchObject({ code: 'kill_switch' });
    expect(db.state.deletes).toHaveLength(0);
  });

  it('frees the day key when the purge fails, so a retry can run', async () => {
    const db = fakeD1(150, { failOnDelete: 2 });
    await expect(run({ CHAT_DB: db })).rejects.toThrow('D1_ERROR');
    expect(db.state.keys.size).toBe(0);

    await expect(run({ CHAT_DB: db })).resolves.toEqual({ duplicate: false, deleted: 50, more: false });
    expect([...db.state.keys]).toEqual(['chat_log:purge:2026-12-16']);
  });

  it('does nothing without the binding', async () => {
    await expect(run({})).resolves.toBeNull();
  });
});
