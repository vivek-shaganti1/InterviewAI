import type { CompareMode } from "./types";

function canon(v: unknown): string {
  return JSON.stringify(v);
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (typeof a === "number" && typeof b === "number") return a === b || (Number.isNaN(a) && Number.isNaN(b));
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
  if (a && b && typeof a === "object" && typeof b === "object") {
    const ka = Object.keys(a as object).sort();
    const kb = Object.keys(b as object).sort();
    return canon(ka) === canon(kb) && ka.every((k) => deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
  }
  return a === b;
}

function sortedCanon(list: unknown[]): string[] {
  return list.map(canon).sort();
}

/** Server-side comparison of a function's actual return value against the expected value. */
export function outputsMatch(actual: unknown, expected: unknown, mode: CompareMode): boolean {
  switch (mode) {
    case "float":
      return typeof actual === "number" && typeof expected === "number" && Math.abs(actual - expected) <= 1e-5 * Math.max(1, Math.abs(expected));
    case "unordered":
      if (!Array.isArray(actual) || !Array.isArray(expected) || actual.length !== expected.length) return false;
      return canon(sortedCanon(actual)) === canon(sortedCanon(expected));
    case "unorderedNested": {
      if (!Array.isArray(actual) || !Array.isArray(expected) || actual.length !== expected.length) return false;
      if (!actual.every(Array.isArray)) return false;
      const norm = (outer: unknown[]) => (outer as unknown[][]).map((inner) => canon(sortedCanon(inner))).sort();
      return canon(norm(actual)) === canon(norm(expected));
    }
    case "exact":
    default:
      return deepEqual(actual, expected);
  }
}
