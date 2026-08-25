// ════════════════════════════════════════════════════════════════
// Enterprise Room Configuration Engine
// AI Interview Intelligence Platform
// ════════════════════════════════════════════════════════════════

export interface RoomConfig {
  // Topic Focus Distribution (Sum should ideally be 100, but they can be raw weights)
  resumeFocus: number;
  jdFocus: number;
  dsaFocus: number;
  sysDesignFocus: number;
  behavioralFocus: number;

  // AI Behavior Controls
  technicalFocus: number;       // 0-100 (0=behavioral, 100=technical)
  questionCount: number;        // 3-15
  interviewDuration: number;    // minutes (15-90)
  
  // Advanced Coding Round Config
  enableCodingRound: boolean;
  numberOfCodingQuestions: number; // 1-5
  codingDifficulty: 'Easy' | 'Medium' | 'Hard' | 'Mixed';
  codingTimeLimit: number; // 15, 30, 45, 60 mins
  codingCategories: string[]; // e.g., 'Arrays', 'System Design'

  // Telemetry & Security
  telemetryStrictness: 'low' | 'medium' | 'high' | 'paranoid';
  antiCheatingLevel: 'relaxed' | 'standard' | 'strict' | 'maximum';
  webcamRequired: boolean;
  voiceModeEnabled: boolean;
  screenShareRequired: boolean;

  // Interview Style
  stressTestIntensity: number;      // 0-100
  followUpAggressiveness: number;   // 0-100
  authenticSensitivity: number;     // 0-100
  behavioralIntensity: 'light' | 'medium' | 'deep' | 'forensic';

  // Scoring Weights (must sum to 100)
  resumeWeight: number;        // 0-40
  jobDescWeight: number;       // 0-40
  roleWeight: number;          // 0-40

  // Extras
  roleTitle: string;
  jobDescription: string;
  customInstructions: string;
  experienceLevel?: string;
  skillsRequired?: string[];
  interviewType?: string;
  difficulty?: string;
  department?: string;
  employmentType?: string;
}

/**
 * Maps the create-room screen's 0–10 strictness slider onto the stored
 * telemetry strictness level. The slider previously reached the server and was
 * then dropped on the floor, so moving it changed nothing about the interview.
 */
export function strictnessToTelemetryLevel(value: number): RoomConfig['telemetryStrictness'] {
  if (value <= 3) return 'low';
  if (value <= 6) return 'medium';
  if (value <= 8) return 'high';
  return 'paranoid';
}

/** Maps the 0–10 cheating-sensitivity slider onto the anti-cheating level. */
export function sensitivityToAntiCheatLevel(value: number): RoomConfig['antiCheatingLevel'] {
  if (value <= 3) return 'relaxed';
  if (value <= 6) return 'standard';
  if (value <= 8) return 'strict';
  return 'maximum';
}

export const DEFAULT_ROOM_CONFIG: RoomConfig = {
  resumeFocus: 20,
  jdFocus: 20,
  dsaFocus: 20,
  sysDesignFocus: 20,
  behavioralFocus: 20,
  technicalFocus: 60,
  questionCount: 5,
  interviewDuration: 45,
  enableCodingRound: true,
  numberOfCodingQuestions: 1,
  codingDifficulty: 'Mixed',
  codingTimeLimit: 30,
  codingCategories: ['Arrays', 'Strings', 'HashMap'],
  telemetryStrictness: 'medium',
  antiCheatingLevel: 'standard',
  webcamRequired: true,
  voiceModeEnabled: true,
  screenShareRequired: true,
  stressTestIntensity: 30,
  followUpAggressiveness: 50,
  authenticSensitivity: 70,
  behavioralIntensity: 'medium',
  resumeWeight: 20,
  jobDescWeight: 40,
  roleWeight: 40,
  roleTitle: '',
  jobDescription: '',
  customInstructions: '',
  experienceLevel: 'Mid Level',
  skillsRequired: [],
  interviewType: 'technical',
  difficulty: 'Medium',
};

// ─── Template Presets ───────────────────────────────────────────

export interface RoomTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  config: Partial<RoomConfig>;
}

export const ROOM_TEMPLATES: RoomTemplate[] = [
  {
    id: 'frontend-engineer',
    name: 'Frontend Engineer',
    description: 'React/TypeScript focus with coding challenges and UI architecture',
    icon: '🖥️',
    config: {
      technicalFocus: 70,
      questionCount: 6,
      enableCodingRound: true,
      numberOfCodingQuestions: 2,
      codingDifficulty: 'Medium',
      codingTimeLimit: 45,
      codingCategories: ['React', 'JavaScript', 'DOM'],
      behavioralIntensity: 'medium',
      stressTestIntensity: 40,
      roleTitle: 'Frontend Engineer',
    },
  },
  {
    id: 'backend-systems',
    name: 'Backend / System Design',
    description: 'Distributed systems, API design, database architecture deep dive',
    icon: '⚙️',
    config: {
      technicalFocus: 85,
      questionCount: 5,
      enableCodingRound: true,
      numberOfCodingQuestions: 3,
      codingDifficulty: 'Hard',
      codingTimeLimit: 60,
      codingCategories: ['System Design', 'Backend', 'Database Design'],
      behavioralIntensity: 'medium',
      stressTestIntensity: 50,
      followUpAggressiveness: 70,
      roleTitle: 'Backend Engineer',
    },
  },
  {
    id: 'ml-engineer',
    name: 'ML / AI Engineer',
    description: 'Machine learning concepts, model architecture, research depth',
    icon: '🧠',
    config: {
      technicalFocus: 90,
      questionCount: 5,
      enableCodingRound: true,
      numberOfCodingQuestions: 2,
      codingDifficulty: 'Hard',
      codingTimeLimit: 60,
      codingCategories: ['Python', 'DSA', 'Math'],
      behavioralIntensity: 'light',
      stressTestIntensity: 35,
      authenticSensitivity: 85,
      roleTitle: 'ML Engineer',
    },
  },
  {
    id: 'behavioral-leadership',
    name: 'Behavioral / Leadership',
    description: 'Communication, conflict resolution, team leadership assessment',
    icon: '🤝',
    config: {
      technicalFocus: 15,
      questionCount: 8,
      enableCodingRound: false,
      numberOfCodingQuestions: 0,
      codingDifficulty: 'Easy',
      codingTimeLimit: 15,
      codingCategories: [],
      behavioralIntensity: 'deep',
      stressTestIntensity: 60,
      followUpAggressiveness: 80,
      roleTitle: 'Engineering Manager',
    },
  },
  {
    id: 'full-stack',
    name: 'Full Stack Engineer',
    description: 'End-to-end development skills, frontend + backend + deployment',
    icon: '🔧',
    config: {
      technicalFocus: 65,
      questionCount: 7,
      enableCodingRound: true,
      numberOfCodingQuestions: 2,
      codingDifficulty: 'Mixed',
      codingTimeLimit: 45,
      codingCategories: ['Arrays', 'System Design'],
      behavioralIntensity: 'medium',
      stressTestIntensity: 45,
      roleTitle: 'Full Stack Engineer',
    },
  },
  {
    id: 'security-paranoid',
    name: 'Security-First Assessment',
    description: 'Maximum integrity verification, paranoid telemetry, anti-cheating',
    icon: '🛡️',
    config: {
      technicalFocus: 75,
      questionCount: 5,
      telemetryStrictness: 'paranoid',
      antiCheatingLevel: 'maximum',
      webcamRequired: true,
      authenticSensitivity: 95,
      stressTestIntensity: 70,
      roleTitle: 'Security Engineer',
    },
  },
];

// ─── Utilities ──────────────────────────────────────────────────

// ─── Room Codes ─────────────────────────────────────────────────
// The room code IS the join credential (candidates enter it at /join/<code>),
// so it must be unguessable. `Math.random()` is not a CSPRNG and its
// `.toString(36).substring(2, 8)` form can also yield fewer than 6 characters.
// Room codes are unique in the database, so callers must retry on conflict —
// use `withRoomCodeRetry` below rather than inserting a single generated code.

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I/O/0/1
const ROOM_CODE_LENGTH = 6;

/**
 * Cryptographically secure random bytes via the Web Crypto API, which is
 * available on both the Node runtime (18+) and the browser — this module is
 * also imported by client components, so it must not pull in `node:crypto`.
 */
function secureRandomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

export function generateRoomCode(): string {
  // Rejection sampling keeps the distribution uniform over the 32-char alphabet.
  const alphabetLength = ROOM_CODE_ALPHABET.length;
  const maxUnbiased = 256 - (256 % alphabetLength);

  let code = '';
  while (code.length < ROOM_CODE_LENGTH) {
    const bytes = secureRandomBytes(ROOM_CODE_LENGTH);
    for (const byte of bytes) {
      if (byte >= maxUnbiased) continue;
      code += ROOM_CODE_ALPHABET[byte % alphabetLength];
      if (code.length === ROOM_CODE_LENGTH) break;
    }
  }
  return code;
}

/** Postgres unique-violation SQLSTATE. */
const UNIQUE_VIOLATION = '23505';

export function isUniqueViolation(err: any): boolean {
  return err?.code === UNIQUE_VIOLATION || err?.cause?.code === UNIQUE_VIOLATION;
}

/**
 * Runs `insert` with a freshly generated room code, retrying on a unique
 * violation so a collision surfaces as a retry rather than a raw Postgres
 * 23505 in the recruiter's face.
 */
export async function withRoomCodeRetry<T>(
  insert: (roomCode: string) => Promise<T>,
  attempts = 5
): Promise<T> {
  let lastErr: any;
  for (let i = 0; i < attempts; i++) {
    try {
      return await insert(generateRoomCode());
    } catch (err: any) {
      if (!isUniqueViolation(err)) throw err;
      lastErr = err;
    }
  }
  throw new Error('Could not allocate a unique room code. Please try again.');
}

/**
 * Builds a URL-safe organization slug with a random suffix, so two companies
 * with the same name do not collide on the UNIQUE `organizations.slug` column.
 */
export function generateOrgSlug(name: string): string {
  const suffix = Array.from(secureRandomBytes(3))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
  const base = (name || 'org')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'org';
  return `${base}-${suffix}`;
}

export function mergeConfig(base: RoomConfig, overrides: Partial<RoomConfig>): RoomConfig {
  return { ...base, ...overrides };
}

export const STRICTNESS_LABELS = {
  low: { label: 'Relaxed', color: 'text-green-500', bg: 'bg-green-500/10' },
  medium: { label: 'Standard', color: 'text-yellow-500', bg: 'bg-yellow-500/10' },
  high: { label: 'Strict', color: 'text-orange-500', bg: 'bg-orange-500/10' },
  paranoid: { label: 'Paranoid', color: 'text-red-500', bg: 'bg-red-500/10' },
} as const;

export const ANTI_CHEAT_LABELS = {
  relaxed: { label: 'Relaxed', color: 'text-green-500' },
  standard: { label: 'Standard', color: 'text-yellow-500' },
  strict: { label: 'Strict', color: 'text-orange-500' },
  maximum: { label: 'Maximum', color: 'text-red-500' },
} as const;
