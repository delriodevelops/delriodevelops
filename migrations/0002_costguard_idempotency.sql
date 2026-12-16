-- Keys of work that must run at most once, for costguard's guard.idempotent
-- (src/lib/costguard.js). The chat_log retention cron uses one key per UTC day.
CREATE TABLE IF NOT EXISTS costguard_idempotency (
  key TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);
