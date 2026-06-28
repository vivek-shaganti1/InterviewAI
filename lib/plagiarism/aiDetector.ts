export interface AIDetectorResult {
  aiLikelihoodScore: number; // 0 to 100
  isAIGenerated: boolean;
  explanation: string;
  flags: string[];
}

export class AIDetector {
  /**
   * Analyzes code to determine the likelihood of it being LLM-generated.
   */
  static analyze(code: string, language: string): AIDetectorResult {
    const flags: string[] = [];
    let score = 0;

    const lines = code.split("\n");
    const cleanLines = lines.map(line => line.trim()).filter(line => line.length > 0);

    if (cleanLines.length === 0) {
      return {
        aiLikelihoodScore: 0,
        isAIGenerated: false,
        explanation: "No code provided to analyze.",
        flags: []
      };
    }

    // 1. Check for time/space complexity annotations (extremely common in LLM outputs)
    const complexityPatterns = [
      /time\s+complexity/i,
      /space\s+complexity/i,
      /o\(n\)/i,
      /o\(1\)/i,
      /o\(log\s*n\)/i,
      /o\(n\s*\*\s*m\)/i,
      /o\(n\s*\+\s*m\)/i,
      /o\(n\s*log\s*n\)/i
    ];
    let complexityMatches = 0;
    for (const pattern of complexityPatterns) {
      if (pattern.test(code)) {
        complexityMatches++;
      }
    }
    if (complexityMatches >= 2) {
      flags.push("Contains explicit Time/Space complexity comments");
      score += 25;
    }

    // 2. Check for boilerplate LLM comments (verbose and clean explaining basic operations)
    const boilerplateComments = [
      /\/\/\s*base\s*case/i,
      /#\s*base\s*case/i,
      /\/\/\s*initialize\s+/i,
      /#\s*initialize\s+/i,
      /\/\/\s*helper\s+function/i,
      /#\s*helper\s+function/i,
      /\/\/\s*recursive\s+step/i,
      /#\s*recursive\s+step/i,
      /\/\/\s*check\s+if\s+empty/i,
      /#\s*check\s+if\s+empty/i,
      /\/\/\s*return\s+result/i,
      /#\s*return\s+result/i
    ];
    let commentMatches = 0;
    for (const comment of boilerplateComments) {
      if (comment.test(code)) {
        commentMatches++;
      }
    }
    if (commentMatches >= 2) {
      flags.push(`Contains verbose inline step explanations (${commentMatches} matches)`);
      score += 20;
    }

    // 3. Perfect Indentation Metric
    // Check if every indented line is a multiple of 2 or 4 spaces, which indicates auto-formatting / LLM generation.
    let nonCompliantIndents = 0;
    let compliantIndents = 0;
    for (const line of lines) {
      if (line.trim().length === 0) continue;
      const leadingSpaces = line.match(/^ */)?.[0].length || 0;
      if (leadingSpaces > 0) {
        if (leadingSpaces % 4 === 0 || leadingSpaces % 2 === 0) {
          compliantIndents++;
        } else {
          nonCompliantIndents++;
        }
      }
    }
    const totalIndents = compliantIndents + nonCompliantIndents;
    if (totalIndents > 5 && nonCompliantIndents / totalIndents < 0.05) {
      flags.push("Perfect indent-grid alignment (100% adherence to 2/4-space standard)");
      score += 15;
    }

    // 4. Overly Descriptive CamelCase/SnakeCase Identifier Check
    // LLMs prefer variables like: `charCountMap`, `hasSeenElement`, `longestPathLength`, `memoizedResults`
    const descriptiveNames = [
      /char\w*count/i,
      /frequency\w*map/i,
      /memo\w*table/i,
      /dp\w*table/i,
      /visited\w*set/i,
      /curr\w*node/i,
      /left\w*ptr/i,
      /right\w*ptr/i,
      /is\w*found/i,
      /temp\w*var/i
    ];
    let nameMatches = 0;
    for (const regex of descriptiveNames) {
      if (regex.test(code)) {
        nameMatches++;
      }
    }
    if (nameMatches >= 2) {
      flags.push("Contains common LLM-descriptive identifier patterns");
      score += 20;
    }

    // 5. Check for LeetCode / competitive programming standard class wraps (class Solution)
    if (/class\s+Solution/i.test(code)) {
      flags.push("Uses standard class 'Solution' boilerplate");
      score += 20;
    }

    // Cap score at 100
    score = Math.min(100, score);
    const isAIGenerated = score >= 50;

    let explanation = `AI likelihood score of ${score}%.`;
    if (score >= 70) {
      explanation += " Extremely likely to be AI-generated due to perfect formatting structure and standard LLM comments.";
    } else if (score >= 40) {
      explanation += " Moderately likely to be AI-assisted or copy-pasted from formatted online templates.";
    } else {
      explanation += " Low AI likelihood. Code features handwritten-style variables or comments.";
    }

    return {
      aiLikelihoodScore: score,
      isAIGenerated,
      explanation,
      flags
    };
  }
}
