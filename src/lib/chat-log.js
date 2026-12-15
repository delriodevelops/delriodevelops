/**
 * The assistant's question log, in Cloudflare D1 (binding CHAT_DB, see
 * migrations/). It records what visitors ask, and backs the daily limits:
 * unlike the in-memory rate limiter, D1 is shared by every Worker isolate.
 *
 * Visitors are identified only by a salted hash of their IP. Without the
 * binding (plain `next dev`), logging and the daily limits are skipped.
 *
 * Writes go through costguard: per-request and per-isolate caps, the global
 * WRITE_LIMITER binding and the COSTGUARD_KILL switch. Reads are not limited.
 */
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { createGuard } from './costguard';

function bindings() {
  try {
    return getCloudflareContext().env;
  } catch {
    return null;
  }
}

const guardFor = (env) => createGuard(env, { project: 'portfolio', rateLimiter: env.WRITE_LIMITER });

function database() {
  const env = bindings();
  if (!env?.CHAT_DB) return null;
  return guardFor(env).d1(env.CHAT_DB);
}

/** A stable, non-reversible id for a visitor's IP. */
export async function visitorId(ip) {
  const salt = process.env.CHAT_LOG_SALT || 'iamdelrio-chat';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`));
  return Array.from(new Uint8Array(digest).slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
}

const startOfDay = () => `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;

/** Questions asked today, by this visitor and by everyone. Null without D1. */
export async function countToday(visitor) {
  const db = database();
  if (!db) return null;
  const since = startOfDay();
  const [mine, all] = await db.batch([
    db.prepare('SELECT COUNT(*) AS n FROM chat_log WHERE visitor = ? AND at >= ?').bind(visitor, since),
    db.prepare('SELECT COUNT(*) AS n FROM chat_log WHERE at >= ?').bind(since),
  ]);
  return { visitor: mine.results[0].n, all: all.results[0].n };
}

const insert = (db, { visitor, country, page, question, answer, model, status = 'ok' }) =>
  db
    .prepare('INSERT INTO chat_log (visitor, country, page, question, answer, model, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(visitor, country ?? null, page ?? null, question, answer ?? null, model ?? null, status)
    .run();

export async function logChat(entry) {
  const db = database();
  if (!db) return;
  await insert(db, entry);
}

/**
 * Reserves the log write for one question, before the model is called. The
 * daily limits count rows of this log, so an answer that cannot be logged
 * would escape them. This charges the write against costguard first and
 * rejects with its CostGuardError when writes are off (kill switch, open
 * circuit: status 503) or over a limit (status 429).
 *
 * Resolves to the function that writes the row. That write is already paid
 * for, so it goes straight to D1. Without the binding it resolves to a no-op.
 */
export async function reserveLog() {
  const env = bindings();
  if (!env?.CHAT_DB) return async () => {};
  await guardFor(env).charge(1, 'chat_log');
  return async (entry) => {
    await insert(env.CHAT_DB, entry);
  };
}

/** Newest first; pass the last id seen as `before` for the next page. */
export async function listChats({ limit = 50, before } = {}) {
  const db = database();
  if (!db) return [];
  const query = before
    ? db.prepare('SELECT * FROM chat_log WHERE id < ? ORDER BY id DESC LIMIT ?').bind(before, limit)
    : db.prepare('SELECT * FROM chat_log ORDER BY id DESC LIMIT ?').bind(limit);
  const { results } = await query.all();
  return results;
}
