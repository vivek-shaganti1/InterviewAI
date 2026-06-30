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

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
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
