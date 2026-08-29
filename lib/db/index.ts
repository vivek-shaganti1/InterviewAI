// ════════════════════════════════════════════════════════════════
// Database Entry Point
// Re-exports repositories as the primary API surface
// Also exports raw Drizzle `db` for migration/seed scripts
// ════════════════════════════════════════════════════════════════

// Primary API — all application code should use these
export {
  userRepository,
  interviewRepository,
  leaderboardRepository,
  achievementRepository,
  organizationRepository,
  roomRepository,
  dbAdapter,
} from './repositories';

// Legacy/Migration — direct Drizzle access for schema migrations
// IMPORTANT: Do NOT use this in application/API code
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { POOL_OPTIONS } from './pool-config';
import * as schema from './schema';

const connectionString = process.env.DATABASE_URL;

const globalForDb = globalThis as unknown as {
  conn: postgres.Sql | undefined;
};

let db: ReturnType<typeof drizzle> | null = null;

if (connectionString && !connectionString.includes('placeholder')) {
  const conn = globalForDb.conn ?? postgres(connectionString, POOL_OPTIONS);
  // Cache in every environment, not just development. Each serverless instance
// has its own globalThis, so this does not leak across requests — but without
// it the two modules that build a pool each created their OWN pool in
// production, doubling the connections consumed against Supabase's budget.
globalForDb.conn = conn;
  db = drizzle(conn, { schema });
}

export { db };
