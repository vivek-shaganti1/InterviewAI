export interface CodeSimilarityResult {
  similarityScore: number; // 0 to 100
  matchedTokensCount: number;
  explanation: string;
  fingerprint1: string;
  fingerprint2: string;
}

export class CodeSimilarityEngine {
  private static KEYWORDS = new Set([
    // Control flow
    "if", "else", "elif", "for", "while", "do", "switch", "case", "default", "break", "continue", "return",
    // Declarations & scopes
    "class", "interface", "struct", "enum", "def", "function", "fn", "var", "let", "const", "new", "this", "self",
    "public", "private", "protected", "static", "final", "abstract", "void", "namespace", "using", "import", "from", "include",
    // Types
    "int", "float", "double", "char", "bool", "boolean", "string", "long", "short", "byte", "auto",
    // Exceptions
    "try", "except", "catch", "finally", "throw", "throws", "raise",
    // Async
    "async", "await", "yield",
    // Constants
    "true", "false", "null", "None", "undefined"
  ]);

  private static IGNORED_IDENTIFIERS = new Set([
    "length", "size", "push", "pop", "shift", "unshift", "map", "set", "get", "has", "add", "put", "append",
    "i", "j", "k", "x", "y", "z", "n", "m", "t", "a", "b", "c", "v"
  ]);

  /**
   * Cleans code and returns raw tokens.
   */
  static getRawTokens(code: string, language: string): string[] {
    const lang = language.toLowerCase();
    let cleanCode = code;

    if (["javascript", "js", "typescript", "ts", "java", "c++", "cpp", "c"].includes(lang)) {
      cleanCode = cleanCode.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*/g, "");
    } else if (lang === "python") {
      cleanCode = cleanCode.replace(/"""[\s\S]*?"""/g, "").replace(/'''[\s\S]*?'''/g, "").replace(/#.*/g, "");
    }

    const tokenRegex = /[a-zA-Z_][a-zA-Z0-9_]*|\d+(?:\.\d+)?|==|!=|<=|>=|&&|\|\||\+\+|--|[-+*/%=<>!&|^~]|\{|\}|\[|\]|\(|\)|;|,|\./g;
    return cleanCode.match(tokenRegex) || [];
  }

  /**
   * Tokenizes and normalizes source code for structural similarity comparison.
   * Strips comments/trivia, renames non-keyword identifiers to sequential placeholders.
   */
  static tokenizeAndFingerprint(rawTokens: string[]): string[] {
    const identifierMap = new Map<string, string>();
    let placeholderCounter = 1;

    return rawTokens.map(token => {
      if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(token)) {
        if (this.KEYWORDS.has(token)) {
          return token; // keep language keywords
        }
        if (identifierMap.has(token)) {
          return identifierMap.get(token)!;
        }
        const placeholder = `ID_${placeholderCounter++}`;
        identifierMap.set(token, placeholder);
        return placeholder;
      }
      return token;
    });
  }

  /**
   * Extracts custom non-keyword identifiers.
   */
  private static getCustomIdentifiers(tokens: string[]): Set<string> {
    const set = new Set<string>();
    for (const t of tokens) {
      if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(t) && !this.KEYWORDS.has(t) && t !== "len") {
        const lower = t.toLowerCase();
        if (!this.IGNORED_IDENTIFIERS.has(lower) && t.length > 1) {
          set.add(t);
        }
      }
    }
    return set;
  }

  /**
   * Computes the Longest Common Subsequence (LCS) between two token lists.
   */
  static computeLCS(tokens1: string[], tokens2: string[]): number {
    const n = tokens1.length;
    const m = tokens2.length;
    if (n === 0 || m === 0) return 0;

    let prev = new Array(m + 1).fill(0);
    let curr = new Array(m + 1).fill(0);

    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= m; j++) {
        if (tokens1[i - 1] === tokens2[j - 1]) {
          curr[j] = prev[j - 1] + 1;
        } else {
          curr[j] = Math.max(prev[j], curr[j - 1]);
        }
      }
      prev = [...curr];
    }

    return curr[m];
  }

  /**
   * Compares two pieces of code and returns similarity metrics.
   */
  static compare(code1: string, code2: string, language: string): CodeSimilarityResult {
    const rawTokens1 = this.getRawTokens(code1, language);
    const rawTokens2 = this.getRawTokens(code2, language);

    const tokens1 = this.tokenizeAndFingerprint(rawTokens1);
    const tokens2 = this.tokenizeAndFingerprint(rawTokens2);

    const len1 = tokens1.length;
    const len2 = tokens2.length;

    if (len1 === 0 && len2 === 0) {
      return {
        similarityScore: 0,
        matchedTokensCount: 0,
        explanation: "Both code submissions are empty.",
        fingerprint1: "",
        fingerprint2: ""
      };
    }

    // 1. Structural similarity
    const structuralLcs = this.computeLCS(tokens1, tokens2);
    const structuralScore = Math.round((2 * structuralLcs) / (len1 + len2) * 100);

    // 2. Lexical similarity
    const lexicalLcs = this.computeLCS(rawTokens1, rawTokens2);
    const lexicalScore = Math.round((2 * lexicalLcs) / (rawTokens1.length + rawTokens2.length) * 100);

    let score = structuralScore;

    // Apply custom identifier heuristics for structural scaling
    if (structuralScore < 95) {
      const ids1 = this.getCustomIdentifiers(rawTokens1);
      const ids2 = this.getCustomIdentifiers(rawTokens2);

      let intersection = 0;
      for (const id of ids1) {
        if (ids2.has(id)) intersection++;
      }
      const union = ids1.size + ids2.size - intersection;
      const overlap = union > 0 ? (intersection / union) : 0;

      if (overlap === 0) {
        // structural similarities on different identifier names are heavily penalized
        score = Math.round(structuralScore * 0.35);
      } else {
        score = Math.round(lexicalScore * 0.6 + structuralScore * 0.4);
      }
    }

    let explanation = `Found structural overlap of ${score}% between submissions.`;
    if (score > 80) {
      explanation += " Extremely high structural similarity indicates copy-paste or mechanical renaming.";
    } else if (score > 50) {
      explanation += " Moderate structural similarity. Common algorithmic structure observed.";
    } else {
      explanation += " Low structural similarity. Code appears independent.";
    }

    return {
      similarityScore: score,
      matchedTokensCount: structuralLcs,
      explanation,
      fingerprint1: tokens1.slice(0, 100).join(" "),
      fingerprint2: tokens2.slice(0, 100).join(" ")
    };
  }
}
