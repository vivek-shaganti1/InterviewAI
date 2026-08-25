// ════════════════════════════════════════════════════════════════
// Repository Factory — Database Adapter Selection
// Selects the correct adapter based on DB_PROVIDER env var
//
// FAIL CLOSED: in production the only way to get the in-memory adapter is to
// ask for it explicitly with DB_PROVIDER=memory. Any other provider that cannot
// be initialised throws at import time. Silently falling back used to make
// dashboards render empty and made writes (rooms, invited candidates, team
// members) land in a per-lambda array that vanished on the next cold start,
// with no error surfaced anywhere.
// ════════════════════════════════════════════════════════════════

import { IDatabaseAdapter } from '../interfaces/database.interface';

const dbProvider = process.env.DB_PROVIDER || 'postgres';
const isProduction = process.env.NODE_ENV === 'production';

function loadMemoryAdapter(reason: string): IDatabaseAdapter {
  if (isProduction && dbProvider !== 'memory') {
    throw new Error(
      `[DB] Refusing to start: ${reason}\n` +
      `  DB_PROVIDER=${dbProvider}, NODE_ENV=production.\n` +
      `  The in-memory adapter is NOT a valid production store — it is per-process, ` +
      `it is lost on every cold start, and it silently discards every write.\n` +
      `  Fix the database configuration (DATABASE_URL), or set DB_PROVIDER=memory ` +
      `explicitly if a throwaway store really is intended.`
    );
  }

  console.warn(
    '\n' +
    '  ******************************************************************\n' +
    '  *  IN-MEMORY DATABASE ADAPTER ACTIVE — NOTHING IS PERSISTED.     *\n' +
    `  *  Reason: ${reason}\n` +
    '  *  Every room, candidate, note and member you create here is      *\n' +
    '  *  discarded when this process exits. Development use only.       *\n' +
    '  ******************************************************************\n'
  );

  const { memoryAdapter } = require('../adapters/memory');
  return memoryAdapter as IDatabaseAdapter;
}

let activeAdapter: IDatabaseAdapter;

switch (dbProvider) {
  case 'postgres':
  case 'supabase':
  case 'neon':
  case 'railway': {
    if (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('placeholder')) {
      activeAdapter = loadMemoryAdapter('DATABASE_URL is missing or is a placeholder value.');
    } else {
      // Deliberately NOT wrapped in try/catch: if the Postgres adapter cannot be
      // loaded, that is a fatal misconfiguration and must surface as an error.
      const { postgresAdapter } = require('../adapters/postgres');
      activeAdapter = postgresAdapter;
    }
    break;
  }
  case 'sqlite':
  case 'turso': {
    // No real SQLite/Turso driver is wired up; adapters/sqlite throws on import
    // rather than quietly handing back a non-persistent store.
    const { sqliteAdapter } = require('../adapters/sqlite');
    activeAdapter = sqliteAdapter;
    break;
  }
  case 'memory': {
    activeAdapter = loadMemoryAdapter('DB_PROVIDER=memory was requested explicitly.');
    break;
  }
  default: {
    throw new Error(
      `[DB] Unknown DB_PROVIDER "${dbProvider}". ` +
      `Expected one of: postgres, supabase, neon, railway, sqlite, turso, memory.`
    );
  }
}

// Export Repositories
export const userRepository = activeAdapter.users;
export const interviewRepository = activeAdapter.interviews;
export const leaderboardRepository = activeAdapter.leaderboards;
export const achievementRepository = activeAdapter.achievements;
export const organizationRepository = activeAdapter.organizations;
export const roomRepository = activeAdapter.rooms;
export const dbAdapter = activeAdapter;

export const activeAdapterName =
  dbProvider === 'memory' || !process.env.DATABASE_URL || process.env.DATABASE_URL.includes('placeholder')
    ? 'MemoryAdapter'
    : 'PostgresAdapter';
