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
import * as schema from './schema';

const connectionString = process.env.DATABASE_URL;

const globalForDb = globalThis as unknown as {
  conn: postgres.Sql | undefined;
};

let db: ReturnType<typeof drizzle> | null = null;

if (connectionString && !connectionString.includes('placeholder')) {
  const conn = globalForDb.conn ?? postgres(connectionString, { prepare: false });
  if (process.env.NODE_ENV !== 'production') globalForDb.conn = conn;
  db = drizzle(conn, { schema });
}

export { db };
