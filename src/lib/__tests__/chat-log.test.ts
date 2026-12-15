import { describe, expect, it, beforeEach, vi } from 'vitest';
import { CostGuardError, _resetIsolateState } from '../costguard';

const env: Record<string, unknown> = {};
vi.mock('@opennextjs/cloudflare', () => ({ getCloudflareContext: () => ({ env }) }));

const { logChat, countToday, reserveLog } = await import('../chat-log');

/** A D1 stand-in that records which SQL actually reached the database. */
function fakeD1() {
  const executed: string[] = [];
  const statement = (sql: string) => ({
    bind: () => statement(sql),
    run: async () => {
      executed.push(sql);
      return { meta: { changes: 1 } };
    },
    all: async () => ({ results: [] }),
  });
  return {
    executed,
    prepare: statement,
    batch: async (stmts: unknown[]) => stmts.map(() => ({ results: [{ n: 3 }] })),
  };
}

const entry = { visitor: 'abc', country: 'ES', page: '/', question: 'Hi?', answer: 'Hello', model: 'test' };

describe('chat-log through costguard', () => {
  beforeEach(() => {
    _resetIsolateState();
    for (const key of Object.keys(env)) delete env[key];
  });

  it('writes the log and charges the global write limiter', async () => {
    const db = fakeD1();
    const limit = vi.fn(async () => ({ success: true }));
    Object.assign(env, { CHAT_DB: db, WRITE_LIMITER: { limit } });

    await logChat(entry);

    expect(db.executed).toHaveLength(1);
    expect(db.executed[0]).toMatch(/^INSERT INTO chat_log/);
    expect(limit).toHaveBeenCalledWith({ key: 'portfolio' });
  });

  it('refuses the write once the global limit is reached', async () => {
    const db = fakeD1();
    Object.assign(env, { CHAT_DB: db, WRITE_LIMITER: { limit: async () => ({ success: false }) } });

    await expect(logChat(entry)).rejects.toBeInstanceOf(CostGuardError);
    expect(db.executed).toHaveLength(0);
  });

  it('stops writes with the kill switch but keeps reads working', async () => {
    const db = fakeD1();
    Object.assign(env, { CHAT_DB: db, COSTGUARD_KILL: '1' });

    await expect(logChat(entry)).rejects.toMatchObject({ code: 'kill_switch' });
    expect(db.executed).toHaveLength(0);
    await expect(countToday('abc')).resolves.toEqual({ visitor: 3, all: 3 });
  });

  it('skips logging without the binding', async () => {
    await expect(logChat(entry)).resolves.toBeUndefined();
    await expect(countToday('abc')).resolves.toBeNull();
  });

  it('reserves the write before the answer exists, then writes without charging twice', async () => {
    const db = fakeD1();
    const limit = vi.fn(async () => ({ success: true }));
    Object.assign(env, { CHAT_DB: db, WRITE_LIMITER: { limit } });

    const log = await reserveLog();
    expect(limit).toHaveBeenCalledTimes(1);
    expect(db.executed).toHaveLength(0);

    await log(entry);
    expect(db.executed).toHaveLength(1);
    expect(db.executed[0]).toMatch(/^INSERT INTO chat_log/);
    expect(limit).toHaveBeenCalledTimes(1);
  });

  it('refuses the reservation when writes are off or over the limit', async () => {
    const db = fakeD1();
    Object.assign(env, { CHAT_DB: db, COSTGUARD_KILL: '1' });
    await expect(reserveLog()).rejects.toMatchObject({ code: 'kill_switch', status: 503 });

    delete env.COSTGUARD_KILL;
    env.WRITE_LIMITER = { limit: async () => ({ success: false }) };
    await expect(reserveLog()).rejects.toMatchObject({ code: 'global_rate', status: 429 });
    expect(db.executed).toHaveLength(0);
  });

  it('reserves nothing without the binding', async () => {
    const log = await reserveLog();
    await expect(log(entry)).resolves.toBeUndefined();
  });
});
