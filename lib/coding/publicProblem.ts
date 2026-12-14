/**
 * Builds the candidate-safe view of a bank problem: description, visible
 * examples, the number of hidden tests, the function signature and starter
 * code per language. Hidden tests and the reference solution are left out.
 */
import type { BankProblem } from "./problemBank";
import type { HarnessLanguage, ParamType, ProblemSignature, PublicCodingProblem } from "./types";

const PY_TYPES: Record<ParamType, string> = {
  int: "int", double: "float", bool: "bool", string: "str",
  "int[]": "List[int]", "int[][]": "List[List[int]]", "string[]": "List[str]", "string[][]": "List[List[str]]",
};
const JAVA_TYPES: Record<ParamType, string> = {
  int: "int", double: "double", bool: "boolean", string: "String",
  "int[]": "int[]", "int[][]": "int[][]", "string[]": "String[]", "string[][]": "List<List<String>>",
};
const CPP_TYPES: Record<ParamType, string> = {
  int: "int", double: "double", bool: "bool", string: "string",
  "int[]": "vector<int>", "int[][]": "vector<vector<int>>", "string[]": "vector<string>", "string[][]": "vector<vector<string>>",
};
const JS_DOC: Record<ParamType, string> = {
  int: "number", double: "number", bool: "boolean", string: "string",
  "int[]": "number[]", "int[][]": "number[][]", "string[]": "string[]", "string[][]": "string[][]",
};

export function starterCode(sig: ProblemSignature, language: HarnessLanguage): string {
  const names = sig.params.map((p) => p.name);
  switch (language) {
    case "python":
      return (
        `from typing import List\n\n` +
        `class Solution:\n` +
        `    def ${sig.fn}(self, ${sig.params.map((p) => `${p.name}: ${PY_TYPES[p.type]}`).join(", ")}) -> ${PY_TYPES[sig.returns]}:\n` +
        `        # Write your solution here\n` +
        `        pass\n`
      );
    case "javascript":
      return (
        `/**\n` +
        sig.params.map((p) => ` * @param {${JS_DOC[p.type]}} ${p.name}\n`).join("") +
        ` * @return {${JS_DOC[sig.returns]}}\n */\n` +
        `function ${sig.fn}(${names.join(", ")}) {\n    // Write your solution here\n}\n`
      );
    case "java":
      return (
        `import java.util.*;\n\n` +
        `class Solution {\n` +
        `    public ${JAVA_TYPES[sig.returns]} ${sig.fn}(${sig.params.map((p) => `${JAVA_TYPES[p.type]} ${p.name}`).join(", ")}) {\n` +
        `        // Write your solution here\n` +
        `        ${defaultReturn(sig.returns, "java")}\n` +
        `    }\n}\n`
      );
    case "cpp":
      return (
        `#include <bits/stdc++.h>\nusing namespace std;\n\n` +
        `class Solution {\npublic:\n` +
        `    ${CPP_TYPES[sig.returns]} ${sig.fn}(${sig.params.map((p) => cppParam(p.type, p.name)).join(", ")}) {\n` +
        `        // Write your solution here\n` +
        `        ${defaultReturn(sig.returns, "cpp")}\n` +
        `    }\n};\n`
      );
  }
}

export function cppParam(type: ParamType, name: string): string {
  const t = CPP_TYPES[type];
  return type.endsWith("[]") || type === "string[][]" ? `${t}& ${name}` : `${t} ${name}`;
}
export const CPP_TYPE_MAP = CPP_TYPES;
export const JAVA_TYPE_MAP = JAVA_TYPES;

function defaultReturn(t: ParamType, lang: "java" | "cpp"): string {
  if (t === "int" || t === "double") return "return 0;";
  if (t === "bool") return "return false;";
  if (t === "string") return lang === "java" ? 'return "";' : 'return "";';
  if (lang === "java") {
    if (t === "string[][]") return "return new ArrayList<>();";
    return `return new ${JAVA_TYPES[t].replace(/\[\]/, "[0]")};`;
  }
  return "return {};";
}

/** Human-readable rendering of a value in test examples (JSON, which reads well for every type used). */
export function displayValue(v: unknown): string {
  return JSON.stringify(v);
}

export function displayArgs(sig: ProblemSignature, args: unknown[]): string {
  return sig.params.map((p, i) => `${p.name} = ${displayValue(args[i])}`).join(", ");
}

export function toPublicProblem(p: BankProblem): PublicCodingProblem & {
  title: string; description: string; difficulty: "Easy" | "Medium" | "Hard"; category: string;
  visibleTestCases: Array<{ input: string; output: string }>; hiddenTestCases: Array<{ input: string; output: string }>;
} {
  return {
    problemId: p.id,
    title: p.title,
    description: p.description,
    difficulty: p.difficulty,
    category: p.category,
    visibleTestCases: p.visibleTests.map((t) => ({ input: displayArgs(p.signature, t.args), output: displayValue(t.expected) })),
    // Hidden tests are resolved on the server from the bank by problemId; they
    // are never put in question metadata, so they cannot reach the browser.
    hiddenTestCases: [],
    hiddenTestCount: p.hiddenTests.length,
    signature: p.signature,
    starterCode: {
      python: starterCode(p.signature, "python"),
      javascript: starterCode(p.signature, "javascript"),
      java: starterCode(p.signature, "java"),
      cpp: starterCode(p.signature, "cpp"),
    },
  };
}
