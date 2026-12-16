/**
 * Worker entry: OpenNext's generated worker plus a scheduled handler for the
 * chat_log retention cron (purgeOldChats in src/lib/chat-log.js).
 *
 * To take effect, wrangler.jsonc needs "main": "custom-worker.js" and
 * "triggers": { "crons": ["0 3 * * *"] }. The generated worker only exists
 * after `npm run cf:build`; wrangler resolves the import when it bundles.
 */
import { default as handler } from './.open-next/worker.js';
import { purgeOldChats } from './src/lib/chat-log.js';

export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from './.open-next/worker.js';

export default {
  fetch: handler.fetch,

  async scheduled(event, env) {
    const result = await purgeOldChats(env);
    console.log(JSON.stringify({ cron: event.cron, chat_log_purge: result }));
  },
};
