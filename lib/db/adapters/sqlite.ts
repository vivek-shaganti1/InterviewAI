// ════════════════════════════════════════════════════════════════
// SQLite Adapter — Falls back to Memory for now
// In production, this would use better-sqlite3 or libsql via Drizzle
// ════════════════════════════════════════════════════════════════

import { IDatabaseAdapter } from '../interfaces/database.interface';
import { memoryAdapter } from './memory';

// For local development without any database engine installed,
// SQLite gracefully falls back to the memory adapter.
// A full implementation would use drizzle-orm/better-sqlite3 here.

export const sqliteAdapter: IDatabaseAdapter = memoryAdapter;
