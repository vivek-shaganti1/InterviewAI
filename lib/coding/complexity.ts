/**
 * Empirical complexity estimation.
 *
 * Method (in the spirit of the BSD-licensed `big_O` Python package by Pietro
 * Berkes, which times a function on inputs of growing n and fits complexity
 * classes; no code is copied from it):
 *
 *  1. The driver times the candidate's function AND the reference optimal
 *     solution on the same generated inputs, n doubling each step, inside the
 *     same sandbox run (same machine, same load).
 *  2. We fit the log-log slope of time vs n (least squares). Slope ~0 is O(1),
 *     ~0.1 O(log n), ~1 O(n), ~1.1 O(n log n), ~2 O(n^2), ~3 O(n^3).
 *  3. The verdict compares the candidate's slope with the reference's slope
 *     rather than with an absolute table, which cancels most machine noise and
 *     constant overheads: a difference under 0.2 is the same class (optimal),
 *     under 0.5 is an extra log factor or noise (acceptable), more is a worse
 *     class (suboptimal). With no reference curve we fall back to comparing the
 *     estimated class with the problem's known optimal class.
 *
 * Limits: timings on a shared Judge0 box are noisy; O(n) vs O(n log n) cannot
 * be told apart reliably over one or two decades of n (they are graded the same
 * way here); inputs are random, so worst cases that random data never hits
 * (e.g. quicksort on sorted input) are not exercised unless the generator is
 * written for it. Space is measured only in Python (tracemalloc peak during the
 * call, which includes the returned value).
 */
import type { BenchPoint, ComplexityClass, ComplexityReport, ComplexityVerdict, MemPoint } from "./types";
import type { BankProblem } from "./problemBank";

const CLASS_RANK: Record<ComplexityClass, number> = { "1": 0, "log n": 1, "sqrt n": 2, n: 3, "n log n": 4, "n^2": 6, "n^3": 7 };

export function bigO(c: ComplexityClass | null): string {
  return c ? `O(${c})` : "unknown";
}

/** Least-squares slope of ln(y) against ln(n). */
export function logLogSlope(points: Array<{ n: number; y: number }>, minPoints = 3): number | null {
  const pts = points.filter((p) => p.n > 0 && p.y > 0);
  if (pts.length < minPoints) return null;
  const xs = pts.map((p) => Math.log(p.n));
  const ys = pts.map((p) => Math.log(p.y));
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0, den = 0;
  for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  return den === 0 ? null : num / den;
}

/** Space grows in allocator steps (dict/list doubling), so only coarse classes are reported. */
export function spaceClassFromSlope(s: number | null): ComplexityClass | null {
  if (s === null) return null;
  if (s < 0.3) return "1";
  if (s < 0.75) return "sqrt n";
  if (s < 1.5) return "n";
  return "n^2";
}

export function classFromSlope(s: number | null): ComplexityClass | null {
  if (s === null) return null;
  if (s < 0.06) return "1";
  if (s < 0.3) return "log n";
  if (s < 0.75) return "sqrt n";
  if (s < 1.07) return "n";
  if (s < 1.45) return "n log n";
  if (s < 2.45) return "n^2";
  return "n^3";
}

/**
 * Drop the smallest sizes whose timing is dominated by fixed call overhead
 * for growing classes: keep points from the first one above 0.05 ms when at
 * least three such points exist.
 */
function usableTimePoints(points: BenchPoint[]): BenchPoint[] {
  const above = points.filter((p) => p.ms >= 0.05);
  // Sub-timer-resolution results (a constant-time stub can report 0 ms) are
  // floored rather than dropped, so they read as flat instead of unmeasured.
  return (above.length >= 3 ? above : points).map((p) => ({ n: p.n, ms: Math.max(p.ms, 0.0001) }));
}

/** Memory peaks below 2 KB are noise (interpreter bookkeeping); floor them so O(1) reads as flat. */
function memPoints(points: MemPoint[]) {
  return points.map((p) => ({ n: p.n, y: Math.max(2, p.kb) }));
}

function verdictFromDelta(delta: number): ComplexityVerdict {
  if (delta < 0.2) return "optimal";
  if (delta < 0.5) return "acceptable";
  return "suboptimal";
}

function verdictFromClasses(measured: ComplexityClass, optimal: ComplexityClass): ComplexityVerdict {
  const d = CLASS_RANK[measured] - CLASS_RANK[optimal];
  if (d <= 0) return "optimal";
  // An extra log factor (n vs n log n, 1 vs log n) is graded as acceptable.
  if (d === 1) return "acceptable";
  return "suboptimal";
}

function scoreFor(verdict: ComplexityVerdict, delta: number | null): number | null {
  switch (verdict) {
    case "optimal": return 100;
    case "acceptable": return 75;
    case "suboptimal": return delta !== null && delta >= 1.5 ? 20 : 40;
    default: return null;
  }
}

export interface RawBench {
  candTime: BenchPoint[];
  refTime: BenchPoint[];
  candMem: MemPoint[];
  refMem: MemPoint[];
  candError: string | null;
  refError: string | null;
}

export function analyseComplexity(
  problem: BankProblem,
  raw: RawBench | null,
  opts: { passRate: number; judge0MemoryKb: number | null; judge0TimeSec: number | null; notMeasuredReason?: string }
): ComplexityReport {
  const base: ComplexityReport = {
    measured: false,
    sizeVariable: problem.bench.sizeVariable,
    candidate: { time: [], memory: [], estimatedTime: null, estimatedSpace: null, timeSlope: null, spaceSlope: null },
    reference: { time: [], memory: [], estimatedTime: null, estimatedSpace: null },
    optimal: { ...problem.optimal },
    slowdownVsReference: null,
    slowdownAtN: null,
    timeVerdict: "not_measured",
    spaceVerdict: "not_measured",
    timeScore: null,
    spaceScore: null,
    summary: "",
    judge0MemoryKb: opts.judge0MemoryKb,
    judge0TimeSec: opts.judge0TimeSec,
  };

  if (!raw) {
    base.reason = opts.notMeasuredReason || "Complexity was not measured.";
    base.summary = `${base.reason} Optimal for this problem: time ${problem.optimal.time}, space ${problem.optimal.space}.`;
    return base;
  }

  base.measured = true;
  base.candidate.time = raw.candTime;
  base.candidate.memory = raw.candMem;
  base.reference.time = raw.refTime;
  base.reference.memory = raw.refMem;
  if (raw.candError) base.candidate.error = raw.candError;

  // ---- time
  const cSlope = logLogSlope(usableTimePoints(raw.candTime).map((p) => ({ n: p.n, y: p.ms })));
  const rSlope = logLogSlope(usableTimePoints(raw.refTime).map((p) => ({ n: p.n, y: p.ms })));
  base.candidate.timeSlope = cSlope === null ? null : round(cSlope, 3);
  base.candidate.estimatedTime = classFromSlope(cSlope);
  base.reference.estimatedTime = classFromSlope(rSlope);

  // Largest n both completed: how many times slower than the reference.
  const refByN = new Map(raw.refTime.map((p) => [p.n, p.ms]));
  const common = raw.candTime.filter((p) => p.ms > 0 && refByN.has(p.n) && (refByN.get(p.n) as number) > 0);
  if (common.length > 0) {
    const last = common[common.length - 1];
    base.slowdownVsReference = round(last.ms / (refByN.get(last.n) as number), 2);
    base.slowdownAtN = last.n;
  }

  let timeDelta: number | null = null;
  const firstSize = problem.bench.sizes[0];
  const timedOutEarly = raw.candTime.length === 0 && !!raw.candError;
  if (timedOutEarly) {
    // Could not finish even the smallest input: far worse than the reference.
    base.timeVerdict = "suboptimal";
    timeDelta = 2;
    base.candidate.estimatedTime = null;
  } else if (cSlope !== null && rSlope !== null) {
    timeDelta = cSlope - rSlope;
    base.timeVerdict = verdictFromDelta(timeDelta);
    // Allocation/GC effects can inflate the reference's slope at large n
    // (seen with JS Maps: ~1.3 for a linear solution). A clearly quadratic
    // curve against a near-linear optimum is suboptimal regardless.
    // Both curves flat (sub-microsecond calls): slope differences are timer noise.
    if (cSlope < 0.35 && rSlope < 0.35) {
      base.timeVerdict = "optimal";
      timeDelta = 0;
    }
    if (cSlope >= 1.6 && CLASS_RANK[problem.optimal.timeClass] <= CLASS_RANK["n log n"]) {
      base.timeVerdict = "suboptimal";
      timeDelta = Math.max(timeDelta, 1);
    }
  } else if (base.candidate.estimatedTime) {
    base.timeVerdict = verdictFromClasses(base.candidate.estimatedTime, problem.optimal.timeClass);
  } else if (raw.candError && raw.candTime.length < 3 && raw.refTime.length >= 3) {
    // Stopped after one or two sizes while the reference ran them all.
    base.timeVerdict = "suboptimal";
    timeDelta = 1;
  }

  // ---- space (Python only)
  // Allocation is deterministic, so two sizes are enough (a slow candidate may
  // only complete the smallest sizes under the memory pass's time cut-off).
  const cm = logLogSlope(memPoints(raw.candMem), 2);
  const rm = logLogSlope(memPoints(raw.refMem), 2);
  base.candidate.spaceSlope = cm === null ? null : round(cm, 3);
  base.candidate.estimatedSpace = spaceClassFromSlope(cm);
  base.reference.estimatedSpace = spaceClassFromSlope(rm);
  let spaceDelta: number | null = null;
  if (cm !== null && rm !== null && base.candidate.estimatedSpace && base.reference.estimatedSpace) {
    spaceDelta = cm - rm;
    const d = CLASS_RANK[base.candidate.estimatedSpace] - CLASS_RANK[base.reference.estimatedSpace];
    base.spaceVerdict = d <= 0 ? "optimal" : d === 1 ? "acceptable" : "suboptimal";
  } else if (base.candidate.estimatedSpace) {
    base.spaceVerdict = verdictFromClasses(base.candidate.estimatedSpace, problem.optimal.spaceClass);
  }

  // Complexity of a wrong answer means little: `return 0` is O(1). Scale the
  // deterministic scores by the fraction of tests passed.
  const pr = Math.max(0, Math.min(1, opts.passRate));
  const ts = scoreFor(base.timeVerdict, timeDelta);
  const ss = scoreFor(base.spaceVerdict, spaceDelta);
  base.timeScore = ts === null ? null : Math.round(ts * pr);
  base.spaceScore = ss === null ? null : Math.round(ss * pr);

  // ---- summary for recruiters
  const parts: string[] = [];
  if (timedOutEarly) {
    parts.push(`Time: did not finish the smallest benchmark input (n=${firstSize}) within the limit (${raw.candError}); far slower than the optimal ${problem.optimal.time}.`);
  } else {
    parts.push(
      `Time: measured ~${bigO(base.candidate.estimatedTime)} (log-log slope ${fmt(cSlope)}; reference ${fmt(rSlope)}) vs optimal ${problem.optimal.time} -> ${base.timeVerdict}.` +
        (base.slowdownVsReference !== null ? ` ${base.slowdownVsReference}x the reference time at n=${base.slowdownAtN}.` : "") +
        (raw.candError ? ` Benchmark stopped early: ${raw.candError}.` : "")
    );
  }
  if (base.spaceVerdict !== "not_measured") {
    parts.push(`Space: measured ~${bigO(base.candidate.estimatedSpace)} peak allocation (slope ${fmt(cm)}; reference ${fmt(rm)}) vs optimal ${problem.optimal.space} -> ${base.spaceVerdict}.`);
  } else {
    parts.push(`Space: not measured empirically for this language (optimal ${problem.optimal.space}).`);
  }
  if (pr < 1) parts.push(`Complexity scores scaled by the ${Math.round(pr * 100)}% test pass rate.`);
  parts.push(`Size variable: ${problem.bench.sizeVariable}.`);
  base.summary = parts.join(" ");
  return base;
}

function round(x: number, d: number) {
  const f = 10 ** d;
  return Math.round(x * f) / f;
}
function fmt(x: number | null) {
  return x === null ? "n/a" : x.toFixed(2);
}
