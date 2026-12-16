import { describe, expect, it, beforeEach, vi } from 'vitest';
import { _resetIsolateState } from '../../../../lib/costguard';

const env: Record<string, unknown> = {};
vi.mock('@opennextjs/cloudflare', () => ({ getCloudflareContext: () => ({ env }) }));

const { create } = vi.hoisted(() => ({
  create: vi.fn(async () => ({ model: 'test', choices: [{ message: { content: 'Hello' } }] })),
}));
vi.mock('../../../../lib/opencode', () => ({ createOpenCodeClient: () => ({ chat: { completions: { create } } }) }));
vi.mock('../../../../lib/assistant-context', () => ({ loadSystemPrompt: async () => 'system' }));

const { POST } = await import('../route');

/** A D1 stand-in: nobody has asked anything today, and it records the writes that reach it. */
function fakeD1() {
  const executed: string[] = [];
  const statement = (sql: string) => ({
    bind: () => statement(sql),
    run: async () => {
      executed.push(sql);
      return { meta: { changes: 1 } };
    },
  });
  return {
    executed,
    prepare: statement,
    batch: async (stmts: unknown[]) => stmts.map(() => ({ results: [{ n: 0 }] })),
  };
}

// Without CHAT_LIMITER the per-minute limiter is in memory and keyed by IP: every test asks from its own address.
let visitors = 0;
const ask = () =>
  POST(
    new Request('http://localhost/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': `10.0.0.${++visitors}` },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Hi?' }] }),
    })
  );

describe('POST /api/chat', () => {
  beforeEach(() => {
    _resetIsolateState();
    create.mockClear();
    for (const key of Object.keys(env)) delete env[key];
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('answers and logs the question', async () => {
    const db = fakeD1();
    Object.assign(env, { CHAT_DB: db, WRITE_LIMITER: { limit: async () => ({ success: true }) } });

    const response = await ask();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ answer: 'Hello' });
    expect(create).toHaveBeenCalledTimes(1);
    expect(db.executed).toHaveLength(1);
  });

  it('does not call the model while the kill switch is on', async () => {
    const db = fakeD1();
    Object.assign(env, { CHAT_DB: db, COSTGUARD_KILL: '1' });

    const response = await ask();

    expect(response.status).toBe(503);
    expect(create).not.toHaveBeenCalled();
    expect(db.executed).toHaveLength(0);
  });

  it('does not call the model once the global write limit is reached', async () => {
    const db = fakeD1();
    Object.assign(env, { CHAT_DB: db, WRITE_LIMITER: { limit: async () => ({ success: false }) } });

    const response = await ask();

    expect(response.status).toBe(429);
    expect(create).not.toHaveBeenCalled();
    expect(db.executed).toHaveLength(0);
  });

  it('does not call the model once the per-minute limiter refuses the caller', async () => {
    const db = fakeD1();
    const limit = vi.fn(async () => ({ success: false }));
    Object.assign(env, { CHAT_DB: db, CHAT_LIMITER: { limit }, WRITE_LIMITER: { limit: async () => ({ success: true }) } });

    const response = await ask();

    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('60');
    expect(limit).toHaveBeenCalledWith({ key: `10.0.0.${visitors}` });
    expect(create).not.toHaveBeenCalled();
    expect(db.executed).toHaveLength(0);
  });

  it('still answers without the database (plain next dev)', async () => {
    const response = await ask();

    expect(response.status).toBe(200);
    expect(create).toHaveBeenCalledTimes(1);
  });
});
