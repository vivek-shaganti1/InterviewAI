import type { Options } from 'postgres';

/**
 * Shared connection options for every postgres.js pool in the app.
 *
 * Two separate pools are created (`lib/db/index.ts` and
 * `lib/db/adapters/postgres.ts`). Both previously used postgres.js defaults,
 * which means an unbounded wait for a free connection and no statement timeout.
 * When Supabase ran out of connections, queries did not fail — they hung, so the
 * SSE polling loops kept starting new work that could never finish, and the
 * process grew until it was killed. Every bound below exists to make that
 * failure mode surface as an error instead of as memory growth.
 */
export const POOL_OPTIONS: Options<{}> = {
  prepare: false,
  // Total sockets per pool. Two pools share one Supabase connection budget.
  max: 5,
  // Return sockets to the pooler instead of holding them open for idle SSE
  // requests.
  idle_timeout: 20,
  max_lifetime: 60 * 30,
  // Fail rather than queue forever when the pool is saturated.
  connect_timeout: 10,
  connection: {
    // Server-side ceiling: no single query can pin a connection indefinitely.
    statement_timeout: 15_000,
  },
};
