/**
 * Shared types for the coding-round test harness.
 *
 * This file is safe to import from client components: it holds no test data.
 * The problem bank (with hidden tests and reference solutions) lives in
 * `lib/coding/problemBank.ts` and must only be imported on the server.
 */

export type HarnessLanguage = "python" | "javascript" | "java" | "cpp";

/** Value types a problem signature can use. Kept small so every driver can support them. */
export type ParamType =
  | "int"
  | "double"
  | "bool"
  | "string"
  | "int[]"
  | "int[][]"
  | "string[]"
  | "string[][]";

export interface ProblemParam {
  name: string;
  type: ParamType;
}

export interface ProblemSignature {
  /** camelCase method name, identical in every language (LeetCode style). */
  fn: string;
  params: ProblemParam[];
  returns: ParamType;
}

/**
 * How an actual output is compared with the expected one.
 * - exact:           deep equality
 * - unordered:       a list whose order does not matter
 * - unorderedNested: list of lists, order irrelevant at both levels (e.g. group anagrams)
 * - float:           numeric equality within 1e-5
 */
export type CompareMode = "exact" | "unordered" | "unorderedNested" | "float";

export type ComplexityClass =
  | "1"
  | "log n"
  | "sqrt n"
  | "n"
  | "n log n"
  | "n^2"
  | "n^3";

export type TestStatus =
  | "passed"
  | "wrong_answer"
  | "runtime_error"
  | "time_limit"
  | "compile_error"
  | "not_run";

/** Result of one test case. Hidden tests are never returned to a candidate in this shape. */
export interface TestCaseResult {
  index: number;
  hidden: boolean;
  status: TestStatus;
  passed: boolean;
  /** Display strings (visible tests only). */
  input?: string;
  expected?: string;
  actual?: string;
  error?: string;
  stdout?: string;
  timeMs?: number;
}

export interface BenchPoint {
  n: number;
  ms: number;
}

export interface MemPoint {
  n: number;
  kb: number;
}

export type ComplexityVerdict = "optimal" | "acceptable" | "suboptimal" | "not_measured";

export interface ComplexityReport {
  /** Whether an empirical measurement was made. */
  measured: boolean;
  reason?: string;
  sizeVariable: string;
  candidate: {
    time: BenchPoint[];
    memory: MemPoint[];
    estimatedTime: ComplexityClass | null;
    estimatedSpace: ComplexityClass | null;
    timeSlope: number | null;
    spaceSlope: number | null;
    error?: string;
  };
  reference: {
    time: BenchPoint[];
    memory: MemPoint[];
    estimatedTime: ComplexityClass | null;
    estimatedSpace: ComplexityClass | null;
  };
  optimal: { time: string; space: string; timeClass: ComplexityClass; spaceClass: ComplexityClass };
  /** Candidate time / reference time at the largest n both completed. */
  slowdownVsReference: number | null;
  slowdownAtN: number | null;
  timeVerdict: ComplexityVerdict;
  spaceVerdict: ComplexityVerdict;
  /** Deterministic 0-100 scores derived from the verdicts (null when not measured). */
  timeScore: number | null;
  spaceScore: number | null;
  summary: string;
  /** Peak process memory reported by Judge0 for the whole submission, in KB. */
  judge0MemoryKb: number | null;
  judge0TimeSec: number | null;
}

export interface HarnessRunResult {
  /** false when the harness itself could not run (Judge0 down, unsupported language...). */
  ok: boolean;
  error?: string;
  mode: "run" | "submit";
  language: HarnessLanguage;
  problemId: string;
  compileError: string;
  /** Judge0 status description of the whole submission. */
  judge0Status: string;
  tests: TestCaseResult[];
  visiblePassed: number;
  visibleTotal: number;
  hiddenPassed: number;
  hiddenTotal: number;
  passed: number;
  total: number;
  complexity: ComplexityReport | null;
  stderr: string;
}

/** Client-facing coding metadata attached to a coding question (no hidden data). */
export interface PublicCodingProblem {
  problemId?: string;
  title?: string;
  description?: string;
  difficulty?: string;
  category?: string;
  visibleTestCases?: Array<{ input: string; output: string }>;
  hiddenTestCount?: number;
  signature?: ProblemSignature;
  starterCode?: Partial<Record<HarnessLanguage, string>>;
}

/** What the candidate is allowed to see after Submit. */
export interface CandidateTestSummary {
  visible: TestCaseResult[];
  visiblePassed: number;
  visibleTotal: number;
  hiddenPassed: number;
  hiddenTotal: number;
  compileError: string;
  harnessAvailable: boolean;
}
