// ════════════════════════════════════════════════════════════════
// SQLite / Turso Adapter — NOT IMPLEMENTED
//
// This module used to `export const sqliteAdapter = memoryAdapter`, so setting
// DB_PROVIDER=sqlite (or turso) handed the application a non-persistent,
// per-process store while reporting success. Nothing was written to disk and
// nothing survived a restart.
//
// Until a real driver is wired up (drizzle-orm/better-sqlite3 or
// drizzle-orm/libsql), asking for this provider is a configuration error.
// ════════════════════════════════════════════════════════════════

import { IDatabaseAdapter } from '../interfaces/database.interface';

function notImplemented(): never {
  throw new Error(
    '[DB] DB_PROVIDER=sqlite/turso is not supported: no SQLite driver is wired up. ' +
    'Use DB_PROVIDER=postgres with a DATABASE_URL, or DB_PROVIDER=memory for a ' +
    'throwaway in-process store during development.'
  );
}

export const sqliteAdapter: IDatabaseAdapter = new Proxy({} as IDatabaseAdapter, {
  get: notImplemented,
});
