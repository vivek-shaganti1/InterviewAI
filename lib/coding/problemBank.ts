/**
 * SERVER-ONLY coding problem bank.
 *
 * Every problem carries structured tests (visible + hidden), a reference optimal
 * solution in Python and JavaScript, its known optimal complexity, and a
 * benchmark input generator used for the empirical complexity check.
 *
 * Hidden tests and reference solutions must never reach the browser: do not
 * import this module from a client component. Client code gets the public view
 * built by `toPublicProblem()` (lib/coding/publicProblem.ts), which carries only
 * the visible examples, the hidden-test count, the signature and starter code.
 *
 * Problem statements are written for this platform; the problems themselves are
 * classic interview exercises (the same ones found on LeetCode and in most
 * algorithm textbooks).
 */
import type { CompareMode, ComplexityClass, ProblemSignature } from "./types";

if (typeof window !== "undefined") {
  throw new Error("lib/coding/problemBank must only be imported on the server (it contains hidden tests).");
}

export interface BankTest {
  args: unknown[];
  expected: unknown;
}

/**
 * Benchmark argument generators, interpreted inside the sandbox by the Python
 * and JavaScript drivers (so large inputs never travel over the network).
 * `n` is the benchmark size.
 */
export type GenSpec =
  | { k: "ints"; min: number; max: number }                 // n random ints
  | { k: "rotated" }                                        // n distinct sorted ints, rotated
  | { k: "const"; value: unknown }                          // fixed value
  | { k: "n"; mul?: number }                                // the int n (times mul)
  | { k: "str"; alphabet: string }                          // n random chars from alphabet
  | { k: "ustr"; distinct: number }                         // n chars cycling over up to `distinct` code points (shuffled)
  | { k: "nested"; open: string; close: string }            // "((( ... )))" of length n
  | { k: "words"; wordLen: number; alphabet: string }       // n random words
  | { k: "intervals"; span: number }                        // n random [start, end] pairs
  | { k: "grid"; density: number };                         // ~sqrt(n) x sqrt(n) grid of 0/1

export interface BankProblem {
  id: string;
  title: string;
  /** Other titles this problem is known by (used to match LLM-planned problems). */
  aliases?: string[];
  difficulty: "Easy" | "Medium" | "Hard";
  category: "Arrays" | "Strings" | "HashMaps" | "DP" | "Graphs";
  description: string;
  signature: ProblemSignature;
  compare: CompareMode;
  visibleTests: BankTest[];
  hiddenTests: BankTest[];
  reference: { python: string; javascript: string };
  optimal: { time: string; space: string; timeClass: ComplexityClass; spaceClass: ComplexityClass };
  bench: { sizeVariable: string; sizes: number[]; args: GenSpec[] };
}

const DEFAULT_SIZES = [1000, 2000, 4000, 8000, 16000, 32000, 64000, 128000];

export const PROBLEM_BANK: BankProblem[] = [
  // ------------------------------------------------------------------ EASY
  {
    id: "two-sum",
    title: "Two Sum",
    difficulty: "Easy",
    category: "HashMaps",
    description:
      "Given an array of integers `nums` and an integer `target`, return the indices of the two numbers that add up to `target`.\n\n" +
      "Exactly one valid pair exists, and you may not use the same element twice. Return the two indices in any order.\n\n" +
      "Constraints: 2 <= nums.length <= 10^5, -10^9 <= nums[i], target <= 10^9.",
    signature: { fn: "twoSum", params: [{ name: "nums", type: "int[]" }, { name: "target", type: "int" }], returns: "int[]" },
    compare: "unordered",
    visibleTests: [
      { args: [[2, 7, 11, 15], 9], expected: [0, 1] },
      { args: [[3, 2, 4], 6], expected: [1, 2] },
      { args: [[3, 3], 6], expected: [0, 1] },
    ],
    hiddenTests: [
      { args: [[1, 5, 9, 13, 2], 15], expected: [3, 4] },
      { args: [[-3, 4, 3, 90], 0], expected: [0, 2] },
      { args: [[0, 4, 3, 0], 0], expected: [0, 3] },
      { args: [[5, 75, 25], 100], expected: [1, 2] },
      { args: [[1000000000, -999999993, 8], 7], expected: [0, 1] },
      { args: [[2, 5, 5, 11], 10], expected: [1, 2] },
    ],
    reference: {
      python: `class Solution:
    def twoSum(self, nums, target):
        seen = {}
        for i, x in enumerate(nums):
            j = seen.get(target - x)
            if j is not None:
                return [j, i]
            seen[x] = i
        return []
`,
      javascript: `function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const j = seen.get(target - nums[i]);
    if (j !== undefined) return [j, i];
    seen.set(nums[i], i);
  }
  return [];
}
`,
    },
    optimal: { time: "O(n)", space: "O(n)", timeClass: "n", spaceClass: "n" },
    // target -1 with non-negative values: no pair exists, so every solution scans fully (worst case).
    bench: { sizeVariable: "n = nums.length", sizes: DEFAULT_SIZES, args: [{ k: "ints", min: 0, max: 1000000000 }, { k: "const", value: -1 }] },
  },
  {
    id: "valid-parentheses",
    title: "Valid Parentheses",
    difficulty: "Easy",
    category: "Strings",
    description:
      "Given a string `s` containing only the characters '(', ')', '{', '}', '[' and ']', return true if the brackets are valid.\n\n" +
      "A string is valid when every opening bracket is closed by the same type of bracket, in the correct order, and every closing bracket has a matching opening bracket.\n\n" +
      "Constraints: 1 <= s.length <= 10^5.",
    signature: { fn: "isValid", params: [{ name: "s", type: "string" }], returns: "bool" },
    compare: "exact",
    visibleTests: [
      { args: ["()"], expected: true },
      { args: ["()[]{}"], expected: true },
      { args: ["(]"], expected: false },
    ],
    hiddenTests: [
      { args: ["([])"], expected: true },
      { args: ["([)]"], expected: false },
      { args: ["{[]}"], expected: true },
      { args: ["("], expected: false },
      { args: ["]"], expected: false },
      { args: ["(((((())))))"], expected: true },
      { args: ["(){}}{"], expected: false },
    ],
    reference: {
      python: `class Solution:
    def isValid(self, s):
        pairs = {')': '(', ']': '[', '}': '{'}
        stack = []
        for c in s:
            if c in pairs:
                if not stack or stack.pop() != pairs[c]:
                    return False
            else:
                stack.append(c)
        return not stack
`,
      javascript: `function isValid(s) {
  const pairs = { ')': '(', ']': '[', '}': '{' };
  const stack = [];
  for (const c of s) {
    if (pairs[c]) {
      if (stack.length === 0 || stack.pop() !== pairs[c]) return false;
    } else stack.push(c);
  }
  return stack.length === 0;
}
`,
    },
    optimal: { time: "O(n)", space: "O(n)", timeClass: "n", spaceClass: "n" },
    bench: { sizeVariable: "n = s.length", sizes: DEFAULT_SIZES, args: [{ k: "nested", open: "(", close: ")" }] },
  },
  {
    id: "best-time-to-buy-and-sell-stock",
    title: "Best Time to Buy and Sell Stock",
    aliases: ["Stock Profit", "Max Profit"],
    difficulty: "Easy",
    category: "Arrays",
    description:
      "You are given an array `prices` where prices[i] is the price of a stock on day i. Choose one day to buy and a later day to sell.\n\n" +
      "Return the maximum profit you can achieve. If no profit is possible, return 0.\n\n" +
      "Constraints: 1 <= prices.length <= 10^5, 0 <= prices[i] <= 10^4.",
    signature: { fn: "maxProfit", params: [{ name: "prices", type: "int[]" }], returns: "int" },
    compare: "exact",
    visibleTests: [
      { args: [[7, 1, 5, 3, 6, 4]], expected: 5 },
      { args: [[7, 6, 4, 3, 1]], expected: 0 },
    ],
    hiddenTests: [
      { args: [[1]], expected: 0 },
      { args: [[2, 4, 1]], expected: 2 },
      { args: [[3, 2, 6, 5, 0, 3]], expected: 4 },
      { args: [[1, 2]], expected: 1 },
      { args: [[2, 1, 2, 1, 0, 1, 2]], expected: 2 },
      { args: [[5, 5, 5]], expected: 0 },
    ],
    reference: {
      python: `class Solution:
    def maxProfit(self, prices):
        lo = float('inf')
        best = 0
        for p in prices:
            if p < lo:
                lo = p
            elif p - lo > best:
                best = p - lo
        return best
`,
      javascript: `function maxProfit(prices) {
  let lo = Infinity, best = 0;
  for (const p of prices) {
    if (p < lo) lo = p;
    else if (p - lo > best) best = p - lo;
  }
  return best;
}
`,
    },
    optimal: { time: "O(n)", space: "O(1)", timeClass: "n", spaceClass: "1" },
    bench: { sizeVariable: "n = prices.length", sizes: DEFAULT_SIZES, args: [{ k: "ints", min: 0, max: 10000 }] },
  },
  {
    id: "reverse-vowels",
    title: "Reverse Vowels of a String",
    difficulty: "Easy",
    category: "Strings",
    description:
      "Given a string `s`, reverse only the vowels in the string and return it. The vowels are 'a', 'e', 'i', 'o' and 'u', in lower or upper case.\n\n" +
      "Constraints: 1 <= s.length <= 3 * 10^5, s consists of printable ASCII characters.",
    signature: { fn: "reverseVowels", params: [{ name: "s", type: "string" }], returns: "string" },
    compare: "exact",
    visibleTests: [
      { args: ["hello"], expected: "holle" },
      { args: ["leetcode"], expected: "leotcede" },
    ],
    hiddenTests: [
      { args: ["aA"], expected: "Aa" },
      { args: ["xyz"], expected: "xyz" },
      { args: ["a"], expected: "a" },
      { args: ["race car"], expected: "race car" },
      { args: ["programming"], expected: "prigrammong" },
      { args: ["AEIOU"], expected: "UOIEA" },
      { args: ["bcd e fgh"], expected: "bcd e fgh" },
    ],
    reference: {
      python: `class Solution:
    def reverseVowels(self, s):
        v = set('aeiouAEIOU')
        a = list(s)
        i, j = 0, len(a) - 1
        while i < j:
            while i < j and a[i] not in v:
                i += 1
            while i < j and a[j] not in v:
                j -= 1
            a[i], a[j] = a[j], a[i]
            i += 1
            j -= 1
        return ''.join(a)
`,
      javascript: `function reverseVowels(s) {
  const v = new Set('aeiouAEIOU');
  const a = s.split('');
  let i = 0, j = a.length - 1;
  while (i < j) {
    while (i < j && !v.has(a[i])) i++;
    while (i < j && !v.has(a[j])) j--;
    const t = a[i]; a[i] = a[j]; a[j] = t;
    i++; j--;
  }
  return a.join('');
}
`,
    },
    optimal: { time: "O(n)", space: "O(n)", timeClass: "n", spaceClass: "n" },
    bench: { sizeVariable: "n = s.length", sizes: DEFAULT_SIZES, args: [{ k: "str", alphabet: "abcdefghijklmnopqrstuvwxyzAEIOU" }] },
  },

  // ---------------------------------------------------------------- MEDIUM
  {
    id: "maximum-subarray",
    title: "Maximum Subarray",
    difficulty: "Medium",
    category: "DP",
    description:
      "Given an integer array `nums`, find the contiguous non-empty subarray with the largest sum and return that sum.\n\n" +
      "Constraints: 1 <= nums.length <= 10^5, -10^4 <= nums[i] <= 10^4.",
    signature: { fn: "maxSubArray", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    compare: "exact",
    visibleTests: [
      { args: [[-2, 1, -3, 4, -1, 2, 1, -5, 4]], expected: 6 },
      { args: [[1]], expected: 1 },
      { args: [[5, 4, -1, 7, 8]], expected: 23 },
    ],
    hiddenTests: [
      { args: [[-1]], expected: -1 },
      { args: [[-2, -1]], expected: -1 },
      { args: [[-3, -2, -5]], expected: -2 },
      { args: [[2, -1, 2]], expected: 3 },
      { args: [[1, 2, 3, -100, 4, 5]], expected: 9 },
      { args: [[0, 0, 0]], expected: 0 },
      { args: [[8, -19, 5, -4, 20]], expected: 21 },
    ],
    reference: {
      python: `class Solution:
    def maxSubArray(self, nums):
        best = cur = nums[0]
        for i in range(1, len(nums)):
            x = nums[i]
            cur = x if cur < 0 else cur + x
            if cur > best:
                best = cur
        return best
`,
      javascript: `function maxSubArray(nums) {
  let best = nums[0], cur = nums[0];
  for (let i = 1; i < nums.length; i++) {
    cur = cur < 0 ? nums[i] : cur + nums[i];
    if (cur > best) best = cur;
  }
  return best;
}
`,
    },
    optimal: { time: "O(n)", space: "O(1)", timeClass: "n", spaceClass: "1" },
    bench: { sizeVariable: "n = nums.length", sizes: DEFAULT_SIZES, args: [{ k: "ints", min: -1000, max: 1000 }] },
  },
  {
    id: "longest-substring-without-repeating",
    title: "Longest Substring Without Repeating Characters",
    difficulty: "Medium",
    category: "Strings",
    description:
      "Given a string `s`, return the length of the longest substring that contains no repeated characters.\n\n" +
      "Constraints: 0 <= s.length <= 5 * 10^4. `s` may contain any characters.",
    signature: { fn: "lengthOfLongestSubstring", params: [{ name: "s", type: "string" }], returns: "int" },
    compare: "exact",
    visibleTests: [
      { args: ["abcabcbb"], expected: 3 },
      { args: ["bbbbb"], expected: 1 },
      { args: ["pwwkew"], expected: 3 },
    ],
    hiddenTests: [
      { args: [""], expected: 0 },
      { args: [" "], expected: 1 },
      { args: ["au"], expected: 2 },
      { args: ["dvdf"], expected: 3 },
      { args: ["abba"], expected: 2 },
      { args: ["tmmzuxt"], expected: 5 },
    ],
    reference: {
      python: `class Solution:
    def lengthOfLongestSubstring(self, s):
        last = {}
        start = best = 0
        for i, c in enumerate(s):
            j = last.get(c, -1)
            if j >= start:
                start = j + 1
            last[c] = i
            if i - start + 1 > best:
                best = i - start + 1
        return best
`,
      javascript: `function lengthOfLongestSubstring(s) {
  const last = new Map();
  let start = 0, best = 0;
  for (let i = 0; i < s.length; i++) {
    const j = last.has(s[i]) ? last.get(s[i]) : -1;
    if (j >= start) start = j + 1;
    last.set(s[i], i);
    if (i - start + 1 > best) best = i - start + 1;
  }
  return best;
}
`,
    },
    optimal: { time: "O(n)", space: "O(min(n, alphabet))", timeClass: "n", spaceClass: "n" },
    // A large alphabet so a brute-force scan cannot stop early after 26 characters.
    bench: { sizeVariable: "n = s.length", sizes: [1000, 2000, 4000, 8000, 16000, 32000], args: [{ k: "ustr", distinct: 40000 }] },
  },
  {
    id: "group-anagrams",
    title: "Group Anagrams",
    difficulty: "Medium",
    category: "HashMaps",
    description:
      "Given an array of strings `strs`, group the anagrams together. Return the groups in any order; the words inside a group may also be in any order.\n\n" +
      "Constraints: 1 <= strs.length <= 10^4, 0 <= strs[i].length <= 100, lowercase English letters.",
    signature: { fn: "groupAnagrams", params: [{ name: "strs", type: "string[]" }], returns: "string[][]" },
    compare: "unorderedNested",
    visibleTests: [
      { args: [["eat", "tea", "tan", "ate", "nat", "bat"]], expected: [["bat"], ["nat", "tan"], ["ate", "eat", "tea"]] },
      { args: [[""]], expected: [[""]] },
      { args: [["a"]], expected: [["a"]] },
    ],
    hiddenTests: [
      { args: [["abc", "bca", "cab", "xyz", "zyx", "q"]], expected: [["abc", "bca", "cab"], ["xyz", "zyx"], ["q"]] },
      { args: [["", ""]], expected: [["", ""]] },
      { args: [["ab", "ba", "ab"]], expected: [["ab", "ba", "ab"]] },
      { args: [["listen", "silent", "enlist", "google", "gogole"]], expected: [["listen", "silent", "enlist"], ["google", "gogole"]] },
      { args: [["a", "b", "c"]], expected: [["a"], ["b"], ["c"]] },
    ],
    reference: {
      python: `class Solution:
    def groupAnagrams(self, strs):
        groups = {}
        for w in strs:
            groups.setdefault(''.join(sorted(w)), []).append(w)
        return list(groups.values())
`,
      javascript: `function groupAnagrams(strs) {
  const groups = new Map();
  for (const w of strs) {
    const key = w.split('').sort().join('');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(w);
  }
  return Array.from(groups.values());
}
`,
    },
    optimal: { time: "O(n * k log k)", space: "O(n * k)", timeClass: "n", spaceClass: "n" },
    bench: { sizeVariable: "n = strs.length (word length k = 6)", sizes: [1000, 2000, 4000, 8000, 16000, 32000, 64000], args: [{ k: "words", wordLen: 6, alphabet: "abcde" }] },
  },
  {
    id: "product-of-array-except-self",
    title: "Product of Array Except Self",
    difficulty: "Medium",
    category: "Arrays",
    description:
      "Given an integer array `nums`, return an array `answer` where answer[i] is the product of all elements of nums except nums[i].\n\n" +
      "Solve it in O(n) time without using division. Every product fits in a 32-bit integer.\n\n" +
      "Constraints: 2 <= nums.length <= 10^5, -30 <= nums[i] <= 30.",
    signature: { fn: "productExceptSelf", params: [{ name: "nums", type: "int[]" }], returns: "int[]" },
    compare: "exact",
    visibleTests: [
      { args: [[1, 2, 3, 4]], expected: [24, 12, 8, 6] },
      { args: [[-1, 1, 0, -3, 3]], expected: [0, 0, 9, 0, 0] },
    ],
    hiddenTests: [
      { args: [[2, 3]], expected: [3, 2] },
      { args: [[0, 0]], expected: [0, 0] },
      { args: [[1, 0]], expected: [0, 1] },
      { args: [[5, 1, 1, 1]], expected: [1, 5, 5, 5] },
      { args: [[-2, -3, 4]], expected: [-12, -8, 6] },
      { args: [[1, 1, 1, 1, 1]], expected: [1, 1, 1, 1, 1] },
    ],
    reference: {
      python: `class Solution:
    def productExceptSelf(self, nums):
        n = len(nums)
        out = [1] * n
        p = 1
        for i in range(n):
            out[i] = p
            p *= nums[i]
        p = 1
        for i in range(n - 1, -1, -1):
            out[i] *= p
            p *= nums[i]
        return out
`,
      javascript: `function productExceptSelf(nums) {
  const n = nums.length, out = new Array(n).fill(1);
  let p = 1;
  for (let i = 0; i < n; i++) { out[i] = p; p *= nums[i]; }
  p = 1;
  for (let i = n - 1; i >= 0; i--) { out[i] = out[i] * p + 0; p *= nums[i]; }
  return out;
}
`,
    },
    optimal: { time: "O(n)", space: "O(1) extra (O(n) output)", timeClass: "n", spaceClass: "n" },
    // Values in {-1, 0, 1} keep every product small so big-integer arithmetic does not distort timing.
    bench: { sizeVariable: "n = nums.length", sizes: DEFAULT_SIZES, args: [{ k: "ints", min: -1, max: 1 }] },
  },
  {
    id: "longest-consecutive-sequence",
    title: "Longest Consecutive Sequence",
    difficulty: "Medium",
    category: "Arrays",
    description:
      "Given an unsorted array of integers `nums`, return the length of the longest run of consecutive integers that can be formed from its elements.\n\n" +
      "Aim for O(n) time.\n\nConstraints: 0 <= nums.length <= 10^5, -10^9 <= nums[i] <= 10^9.",
    signature: { fn: "longestConsecutive", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    compare: "exact",
    visibleTests: [
      { args: [[100, 4, 200, 1, 3, 2]], expected: 4 },
      { args: [[0, 3, 7, 2, 5, 8, 4, 6, 0, 1]], expected: 9 },
    ],
    hiddenTests: [
      { args: [[]], expected: 0 },
      { args: [[1]], expected: 1 },
      { args: [[1, 2, 0, 1]], expected: 3 },
      { args: [[9, 1, 4, 7, 3, -1, 0, 5, 8, -1, 6]], expected: 7 },
      { args: [[10, 5, 12, 3, 55, 30, 4, 11, 2]], expected: 4 },
      { args: [[-5, -4, -3, 100]], expected: 3 },
    ],
    reference: {
      python: `class Solution:
    def longestConsecutive(self, nums):
        s = set(nums)
        best = 0
        for x in s:
            if x - 1 not in s:
                y = x
                while y + 1 in s:
                    y += 1
                if y - x + 1 > best:
                    best = y - x + 1
        return best
`,
      javascript: `function longestConsecutive(nums) {
  const s = new Set(nums);
  let best = 0;
  for (const x of s) {
    if (!s.has(x - 1)) {
      let y = x;
      while (s.has(y + 1)) y++;
      if (y - x + 1 > best) best = y - x + 1;
    }
  }
  return best;
}
`,
    },
    optimal: { time: "O(n)", space: "O(n)", timeClass: "n", spaceClass: "n" },
    bench: { sizeVariable: "n = nums.length", sizes: DEFAULT_SIZES, args: [{ k: "ints", min: 0, max: 200000 }] },
  },
  {
    id: "merge-intervals",
    title: "Merge Intervals",
    difficulty: "Medium",
    category: "Arrays",
    description:
      "Given an array of `intervals` where intervals[i] = [start, end], merge all overlapping intervals (touching intervals such as [1,4] and [4,5] overlap) and return the merged intervals in any order.\n\n" +
      "Constraints: 1 <= intervals.length <= 10^4, 0 <= start <= end <= 10^4.",
    signature: { fn: "merge", params: [{ name: "intervals", type: "int[][]" }], returns: "int[][]" },
    compare: "unordered",
    visibleTests: [
      { args: [[[1, 3], [2, 6], [8, 10], [15, 18]]], expected: [[1, 6], [8, 10], [15, 18]] },
      { args: [[[1, 4], [4, 5]]], expected: [[1, 5]] },
    ],
    hiddenTests: [
      { args: [[[1, 4], [0, 4]]], expected: [[0, 4]] },
      { args: [[[1, 4], [2, 3]]], expected: [[1, 4]] },
      { args: [[[1, 1]]], expected: [[1, 1]] },
      { args: [[[5, 7], [1, 2], [3, 4]]], expected: [[1, 2], [3, 4], [5, 7]] },
      { args: [[[1, 10], [2, 3], [4, 5], [11, 12]]], expected: [[1, 10], [11, 12]] },
      { args: [[[0, 0], [0, 0]]], expected: [[0, 0]] },
    ],
    reference: {
      python: `class Solution:
    def merge(self, intervals):
        intervals = sorted(intervals, key=lambda x: x[0])
        out = []
        for s, e in intervals:
            if out and s <= out[-1][1]:
                if e > out[-1][1]:
                    out[-1][1] = e
            else:
                out.append([s, e])
        return out
`,
      javascript: `function merge(intervals) {
  const a = intervals.slice().sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const [s, e] of a) {
    if (out.length && s <= out[out.length - 1][1]) {
      if (e > out[out.length - 1][1]) out[out.length - 1][1] = e;
    } else out.push([s, e]);
  }
  return out;
}
`,
    },
    optimal: { time: "O(n log n)", space: "O(n)", timeClass: "n log n", spaceClass: "n" },
    bench: { sizeVariable: "n = intervals.length", sizes: DEFAULT_SIZES, args: [{ k: "intervals", span: 1000000 }] },
  },
  {
    id: "coin-change",
    title: "Coin Change",
    difficulty: "Medium",
    category: "DP",
    description:
      "You are given coin denominations `coins` and a total `amount`. Return the fewest number of coins needed to make up exactly that amount, or -1 if it cannot be made. You have an unlimited number of each coin.\n\n" +
      "Constraints: 1 <= coins.length <= 12, 1 <= coins[i] <= 2^31 - 1, 0 <= amount <= 10^4.",
    signature: { fn: "coinChange", params: [{ name: "coins", type: "int[]" }, { name: "amount", type: "int" }], returns: "int" },
    compare: "exact",
    visibleTests: [
      { args: [[1, 2, 5], 11], expected: 3 },
      { args: [[2], 3], expected: -1 },
      { args: [[1], 0], expected: 0 },
    ],
    hiddenTests: [
      { args: [[1], 2], expected: 2 },
      { args: [[186, 419, 83, 408], 6249], expected: 20 },
      { args: [[2, 5, 10, 1], 27], expected: 4 },
      { args: [[3, 7], 5], expected: -1 },
      { args: [[5], 25], expected: 5 },
      { args: [[1, 3, 4], 6], expected: 2 },
    ],
    reference: {
      python: `class Solution:
    def coinChange(self, coins, amount):
        INF = amount + 1
        dp = [0] + [INF] * amount
        for a in range(1, amount + 1):
            best = INF
            for c in coins:
                if c <= a and dp[a - c] + 1 < best:
                    best = dp[a - c] + 1
            dp[a] = best
        return dp[amount] if dp[amount] <= amount else -1
`,
      javascript: `function coinChange(coins, amount) {
  const INF = amount + 1;
  const dp = new Array(amount + 1).fill(INF);
  dp[0] = 0;
  for (let a = 1; a <= amount; a++) {
    for (const c of coins) {
      if (c <= a && dp[a - c] + 1 < dp[a]) dp[a] = dp[a - c] + 1;
    }
  }
  return dp[amount] <= amount ? dp[amount] : -1;
}
`,
    },
    optimal: { time: "O(amount * coins)", space: "O(amount)", timeClass: "n", spaceClass: "n" },
    bench: { sizeVariable: "n = amount (5 coin types)", sizes: [1000, 2000, 4000, 8000, 16000, 32000, 64000], args: [{ k: "const", value: [1, 7, 13, 29, 41] }, { k: "n" }] },
  },
  {
    id: "search-rotated-sorted-array",
    title: "Search in Rotated Sorted Array",
    difficulty: "Medium",
    category: "Arrays",
    description:
      "An ascending array of distinct integers was rotated at an unknown pivot (for example [0,1,2,4,5,6,7] became [4,5,6,7,0,1,2]). Given the rotated array `nums` and an integer `target`, return the index of `target`, or -1 if it is absent.\n\n" +
      "Your algorithm must run in O(log n) time.\n\nConstraints: 1 <= nums.length <= 10^5, values are distinct.",
    signature: { fn: "search", params: [{ name: "nums", type: "int[]" }, { name: "target", type: "int" }], returns: "int" },
    compare: "exact",
    visibleTests: [
      { args: [[4, 5, 6, 7, 0, 1, 2], 0], expected: 4 },
      { args: [[4, 5, 6, 7, 0, 1, 2], 3], expected: -1 },
      { args: [[1], 0], expected: -1 },
    ],
    hiddenTests: [
      { args: [[1], 1], expected: 0 },
      { args: [[3, 1], 1], expected: 1 },
      { args: [[5, 1, 3], 5], expected: 0 },
      { args: [[6, 7, 8, 1, 2, 3, 4, 5], 8], expected: 2 },
      { args: [[1, 3, 5, 7, 9], 9], expected: 4 },
      { args: [[4, 5, 6, 7, 8, 1, 2, 3], 2], expected: 6 },
    ],
    reference: {
      python: `class Solution:
    def search(self, nums, target):
        lo, hi = 0, len(nums) - 1
        while lo <= hi:
            mid = (lo + hi) // 2
            if nums[mid] == target:
                return mid
            if nums[lo] <= nums[mid]:
                if nums[lo] <= target < nums[mid]:
                    hi = mid - 1
                else:
                    lo = mid + 1
            else:
                if nums[mid] < target <= nums[hi]:
                    lo = mid + 1
                else:
                    hi = mid - 1
        return -1
`,
      javascript: `function search(nums, target) {
  let lo = 0, hi = nums.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (nums[mid] === target) return mid;
    if (nums[lo] <= nums[mid]) {
      if (nums[lo] <= target && target < nums[mid]) hi = mid - 1; else lo = mid + 1;
    } else {
      if (nums[mid] < target && target <= nums[hi]) lo = mid + 1; else hi = mid - 1;
    }
  }
  return -1;
}
`,
    },
    optimal: { time: "O(log n)", space: "O(1)", timeClass: "log n", spaceClass: "1" },
    bench: { sizeVariable: "n = nums.length", sizes: DEFAULT_SIZES, args: [{ k: "rotated" }, { k: "const", value: -1 }] },
  },
  {
    id: "number-of-islands",
    title: "Number of Islands",
    difficulty: "Medium",
    category: "Graphs",
    description:
      "Given an m x n grid of 1s (land) and 0s (water), return the number of islands. An island is a group of land cells connected horizontally or vertically; the grid is surrounded by water.\n\n" +
      "Constraints: 1 <= m, n <= 300. (The grid is given as integers 0 and 1.)",
    signature: { fn: "numIslands", params: [{ name: "grid", type: "int[][]" }], returns: "int" },
    compare: "exact",
    visibleTests: [
      { args: [[[1, 1, 1, 1, 0], [1, 1, 0, 1, 0], [1, 1, 0, 0, 0], [0, 0, 0, 0, 0]]], expected: 1 },
      { args: [[[1, 1, 0, 0, 0], [1, 1, 0, 0, 0], [0, 0, 1, 0, 0], [0, 0, 0, 1, 1]]], expected: 3 },
    ],
    hiddenTests: [
      { args: [[[0]]], expected: 0 },
      { args: [[[1]]], expected: 1 },
      { args: [[[1, 0, 1], [0, 1, 0], [1, 0, 1]]], expected: 5 },
      { args: [[[1, 1], [1, 1]]], expected: 1 },
      { args: [[[1, 0, 0, 1]]], expected: 2 },
      { args: [[[1], [0], [1], [1]]], expected: 2 },
    ],
    reference: {
      python: `class Solution:
    def numIslands(self, grid):
        if not grid:
            return 0
        m, n = len(grid), len(grid[0])
        seen = [[False] * n for _ in range(m)]
        count = 0
        for i in range(m):
            for j in range(n):
                if grid[i][j] == 1 and not seen[i][j]:
                    count += 1
                    seen[i][j] = True
                    stack = [(i, j)]
                    while stack:
                        r, c = stack.pop()
                        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                            nr, nc = r + dr, c + dc
                            if 0 <= nr < m and 0 <= nc < n and grid[nr][nc] == 1 and not seen[nr][nc]:
                                seen[nr][nc] = True
                                stack.append((nr, nc))
        return count
`,
      javascript: `function numIslands(grid) {
  const m = grid.length, n = m ? grid[0].length : 0;
  const seen = Array.from({ length: m }, () => new Array(n).fill(false));
  let count = 0;
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) {
    if (grid[i][j] === 1 && !seen[i][j]) {
      count++; seen[i][j] = true;
      const stack = [[i, j]];
      while (stack.length) {
        const [r, c] = stack.pop();
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < m && nc >= 0 && nc < n && grid[nr][nc] === 1 && !seen[nr][nc]) {
            seen[nr][nc] = true; stack.push([nr, nc]);
          }
        }
      }
    }
  }
  return count;
}
`,
    },
    optimal: { time: "O(m * n)", space: "O(m * n)", timeClass: "n", spaceClass: "n" },
    bench: { sizeVariable: "n = number of cells (m * n)", sizes: [1024, 4096, 16384, 65536, 262144], args: [{ k: "grid", density: 0.45 }] },
  },

  // ------------------------------------------------------------------ HARD
  {
    id: "trapping-rain-water",
    title: "Trapping Rain Water",
    difficulty: "Hard",
    category: "Arrays",
    description:
      "Given `height`, a list of non-negative integers describing an elevation map where each bar has width 1, compute how much water it can trap after raining.\n\n" +
      "Constraints: 1 <= height.length <= 2 * 10^4, 0 <= height[i] <= 10^5.",
    signature: { fn: "trap", params: [{ name: "height", type: "int[]" }], returns: "int" },
    compare: "exact",
    visibleTests: [
      { args: [[0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]], expected: 6 },
      { args: [[4, 2, 0, 3, 2, 5]], expected: 9 },
    ],
    hiddenTests: [
      { args: [[1]], expected: 0 },
      { args: [[2, 0, 2]], expected: 2 },
      { args: [[3, 0, 0, 2, 0, 4]], expected: 10 },
      { args: [[5, 4, 3, 2, 1]], expected: 0 },
      { args: [[1, 2, 3, 4, 5]], expected: 0 },
      { args: [[0, 0, 0]], expected: 0 },
      { args: [[5, 2, 1, 2, 1, 5]], expected: 14 },
    ],
    reference: {
      python: `class Solution:
    def trap(self, height):
        i, j = 0, len(height) - 1
        lmax = rmax = water = 0
        while i < j:
            if height[i] < height[j]:
                if height[i] >= lmax:
                    lmax = height[i]
                else:
                    water += lmax - height[i]
                i += 1
            else:
                if height[j] >= rmax:
                    rmax = height[j]
                else:
                    water += rmax - height[j]
                j -= 1
        return water
`,
      javascript: `function trap(height) {
  let i = 0, j = height.length - 1, lmax = 0, rmax = 0, water = 0;
  while (i < j) {
    if (height[i] < height[j]) {
      if (height[i] >= lmax) lmax = height[i]; else water += lmax - height[i];
      i++;
    } else {
      if (height[j] >= rmax) rmax = height[j]; else water += rmax - height[j];
      j--;
    }
  }
  return water;
}
`,
    },
    optimal: { time: "O(n)", space: "O(1)", timeClass: "n", spaceClass: "1" },
    bench: { sizeVariable: "n = height.length", sizes: DEFAULT_SIZES, args: [{ k: "ints", min: 0, max: 1000 }] },
  },
  {
    id: "longest-increasing-subsequence",
    title: "Longest Increasing Subsequence",
    difficulty: "Hard",
    category: "DP",
    description:
      "Given an integer array `nums`, return the length of the longest strictly increasing subsequence.\n\n" +
      "A quadratic dynamic programme is correct; an O(n log n) solution is expected for full marks on complexity.\n\n" +
      "Constraints: 1 <= nums.length <= 10^5, -10^9 <= nums[i] <= 10^9.",
    signature: { fn: "lengthOfLIS", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    compare: "exact",
    visibleTests: [
      { args: [[10, 9, 2, 5, 3, 7, 101, 18]], expected: 4 },
      { args: [[0, 1, 0, 3, 2, 3]], expected: 4 },
      { args: [[7, 7, 7, 7]], expected: 1 },
    ],
    hiddenTests: [
      { args: [[1]], expected: 1 },
      { args: [[4, 10, 4, 3, 8, 9]], expected: 3 },
      { args: [[1, 3, 6, 7, 9, 4, 10, 5, 6]], expected: 6 },
      { args: [[5, 4, 3, 2, 1]], expected: 1 },
      { args: [[1, 2, 3, 4, 5]], expected: 5 },
      { args: [[3, 5, 6, 2, 5, 4, 19, 5, 6, 7, 12]], expected: 6 },
    ],
    reference: {
      python: `import bisect
class Solution:
    def lengthOfLIS(self, nums):
        tails = []
        for x in nums:
            k = bisect.bisect_left(tails, x)
            if k == len(tails):
                tails.append(x)
            else:
                tails[k] = x
        return len(tails)
`,
      javascript: `function lengthOfLIS(nums) {
  const tails = [];
  for (const x of nums) {
    let lo = 0, hi = tails.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (tails[m] < x) lo = m + 1; else hi = m; }
    tails[lo] = x;
  }
  return tails.length;
}
`,
    },
    optimal: { time: "O(n log n)", space: "O(n)", timeClass: "n log n", spaceClass: "n" },
    bench: { sizeVariable: "n = nums.length", sizes: DEFAULT_SIZES, args: [{ k: "ints", min: 0, max: 1000000000 }] },
  },
  {
    id: "minimum-window-substring",
    title: "Minimum Window Substring",
    difficulty: "Hard",
    category: "Strings",
    description:
      "Given strings `s` and `t`, return the shortest substring of `s` that contains every character of `t` (including duplicates). If no such substring exists, return the empty string. The answer is unique when it exists.\n\n" +
      "Constraints: 1 <= s.length, t.length <= 10^5, English letters.",
    signature: { fn: "minWindow", params: [{ name: "s", type: "string" }, { name: "t", type: "string" }], returns: "string" },
    compare: "exact",
    visibleTests: [
      { args: ["ADOBECODEBANC", "ABC"], expected: "BANC" },
      { args: ["a", "a"], expected: "a" },
      { args: ["a", "aa"], expected: "" },
    ],
    hiddenTests: [
      { args: ["ab", "b"], expected: "b" },
      { args: ["aa", "aa"], expected: "aa" },
      { args: ["bba", "ab"], expected: "ba" },
      { args: ["cabwefgewcwaefgcf", "cae"], expected: "cwae" },
      { args: ["abc", "d"], expected: "" },
      { args: ["acbbaca", "aba"], expected: "baca" },
    ],
    reference: {
      python: `class Solution:
    def minWindow(self, s, t):
        need = {}
        for c in t:
            need[c] = need.get(c, 0) + 1
        missing = len(t)
        start = best_lo = 0
        best_len = float('inf')
        for end, c in enumerate(s):
            if need.get(c, 0) > 0:
                missing -= 1
            need[c] = need.get(c, 0) - 1
            if missing == 0:
                while need[s[start]] < 0:
                    need[s[start]] += 1
                    start += 1
                if end - start + 1 < best_len:
                    best_len = end - start + 1
                    best_lo = start
                need[s[start]] += 1
                missing += 1
                start += 1
        return '' if best_len == float('inf') else s[best_lo:best_lo + best_len]
`,
      javascript: `function minWindow(s, t) {
  const need = new Map();
  for (const c of t) need.set(c, (need.get(c) || 0) + 1);
  let missing = t.length, start = 0, bestLo = 0, bestLen = Infinity;
  for (let end = 0; end < s.length; end++) {
    const c = s[end];
    if ((need.get(c) || 0) > 0) missing--;
    need.set(c, (need.get(c) || 0) - 1);
    if (missing === 0) {
      while (need.get(s[start]) < 0) { need.set(s[start], need.get(s[start]) + 1); start++; }
      if (end - start + 1 < bestLen) { bestLen = end - start + 1; bestLo = start; }
      need.set(s[start], need.get(s[start]) + 1); missing++; start++;
    }
  }
  return bestLen === Infinity ? '' : s.slice(bestLo, bestLo + bestLen);
}
`,
    },
    optimal: { time: "O(|s| + |t|)", space: "O(alphabet)", timeClass: "n", spaceClass: "1" },
    bench: { sizeVariable: "n = s.length (t = 'aej')", sizes: DEFAULT_SIZES, args: [{ k: "str", alphabet: "abcdefghij" }, { k: "const", value: "aej" }] },
  },
];

const BY_ID = new Map(PROBLEM_BANK.map((p) => [p.id, p]));

export function getBankProblem(id: string | null | undefined): BankProblem | null {
  if (!id || typeof id !== "string") return null;
  return BY_ID.get(id) ?? null;
}

function normalizeTitle(t: string): string {
  return t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Match an LLM-planned problem to a bank problem by title or alias. */
export function findBankProblemByTitle(title: string | null | undefined): BankProblem | null {
  if (!title) return null;
  const want = normalizeTitle(title);
  if (!want) return null;
  for (const p of PROBLEM_BANK) {
    const names = [p.title, ...(p.aliases || [])].map(normalizeTitle);
    if (names.includes(want)) return p;
  }
  return null;
}

/** Map free-form room categories ("HashMap", "DSA", "Python"...) onto bank categories. */
export function mapCategory(category: string | null | undefined): BankProblem["category"] | null {
  const c = String(category || "").toLowerCase();
  if (c.includes("array")) return "Arrays";
  if (c.includes("string")) return "Strings";
  if (c.includes("hash") || c.includes("map")) return "HashMaps";
  if (c === "dp" || c.includes("dynamic")) return "DP";
  if (c.includes("graph")) return "Graphs";
  return null;
}

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (s.charCodeAt(i) + ((h << 5) - h)) | 0;
  return Math.abs(h);
}

/**
 * Deterministic bank selection. Prefers difficulty + category, then
 * difficulty alone, then anything; never returns a problem already used in
 * this session when another is available.
 */
export function selectBankProblem(opts: {
  difficulty?: string;
  category?: string;
  seed: string;
  excludeIds?: string[];
  excludeTitles?: string[];
}): BankProblem {
  const diff = ["Easy", "Medium", "Hard"].includes(String(opts.difficulty)) ? opts.difficulty : "Medium";
  const cat = mapCategory(opts.category);
  const excludedTitles = new Set((opts.excludeTitles || []).map(normalizeTitle));
  const excluded = (p: BankProblem) => (opts.excludeIds || []).includes(p.id) || excludedTitles.has(normalizeTitle(p.title));

  const tiers: BankProblem[][] = [
    PROBLEM_BANK.filter((p) => p.difficulty === diff && (!cat || p.category === cat)),
    PROBLEM_BANK.filter((p) => p.difficulty === diff),
    PROBLEM_BANK,
  ];
  for (const tier of tiers) {
    const pool = tier.filter((p) => !excluded(p));
    if (pool.length > 0) return pool[hashString(opts.seed) % pool.length];
  }
  return PROBLEM_BANK[hashString(opts.seed) % PROBLEM_BANK.length];
}
