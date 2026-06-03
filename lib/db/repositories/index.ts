// ════════════════════════════════════════════════════════════════
// Repository Factory — Database Adapter Selection
// Selects the correct adapter based on DB_PROVIDER env var
// ════════════════════════════════════════════════════════════════

import { IDatabaseAdapter } from '../interfaces/database.interface';

const dbProvider = process.env.DB_PROVIDER || 'postgres';

let activeAdapter: IDatabaseAdapter;

try {
  switch (dbProvider) {
    case 'postgres':
    case 'supabase':
    case 'neon':
    case 'railway': {
      if (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('placeholder')) {
        console.warn('⚠️ DATABASE_URL is missing or placeholder. Forcing memory adapter fallback.');
        const { memoryAdapter } = require('../adapters/memory');
        activeAdapter = memoryAdapter;
      } else {
        const { postgresAdapter } = require('../adapters/postgres');
        activeAdapter = postgresAdapter;
      }
      break;
    }
    case 'sqlite':
    case 'turso': {
      const { sqliteAdapter } = require('../adapters/sqlite');
      activeAdapter = sqliteAdapter;
      break;
    }
    case 'memory':
    default: {
      const { memoryAdapter } = require('../adapters/memory');
      activeAdapter = memoryAdapter;
      break;
    }
  }
} catch (err) {
  console.warn(`⚠️ Failed to initialize ${dbProvider} adapter. Falling back to memory adapter.`, err);
  const { memoryAdapter } = require('../adapters/memory');
  activeAdapter = memoryAdapter;
}

// Export Repositories
export const userRepository = activeAdapter.users;
export const interviewRepository = activeAdapter.interviews;
export const leaderboardRepository = activeAdapter.leaderboards;
export const achievementRepository = activeAdapter.achievements;
export const organizationRepository = activeAdapter.organizations;
export const roomRepository = activeAdapter.rooms;
export const dbAdapter = activeAdapter;

let determinedName = 'UnknownAdapter';
try {
  determinedName = (activeAdapter as any).__adapter_name;
  if (!determinedName) {
    const { memoryAdapter } = require('../adapters/memory');
    determinedName = activeAdapter === memoryAdapter ? 'MemoryAdapter' : 'PostgresAdapter';
  }
} catch (e) {
  determinedName = 'FallbackAdapter';
}

export const activeAdapterName = determinedName;
