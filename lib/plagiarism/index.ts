import { CodeSimilarityEngine, CodeSimilarityResult } from "./codeSimilarity";
import { AIDetector, AIDetectorResult } from "./aiDetector";
import { BehavioralSimilarityEngine, BehavioralSimilarityResult } from "./behavioralSimilarity";

export interface PlagiarismReport {
  overallRisk: "Low" | "Medium" | "High";
  overallScore: number; // 0 to 100
  codeSimilarity: CodeSimilarityResult | null;
  aiDetector: AIDetectorResult | null;
  behavioralSimilarity: BehavioralSimilarityResult | null;
  explanation: string;
  scannedAt: string;
}

export class PlagiarismEngine {
  /**
   * Runs all plagiarism sub-engines (code structural similarity, AI detection, behavioral matching)
   * and aggregates results into a final report.
   */
  static runScan(
    code: string,
    language: string,
    referenceCode?: string,
    verbalAnswer?: string
  ): PlagiarismReport {
    let codeSimilarity: CodeSimilarityResult | null = null;
    let aiDetector: AIDetectorResult | null = null;
    let behavioralSimilarity: BehavioralSimilarityResult | null = null;

    let codeSimScore = 0;
    let aiScore = 0;
    let behavioralScore = 0;

    const explanations: string[] = [];

    // 1. Structural Similarity Scan (if referenceCode is available to compare against)
    if (referenceCode && referenceCode.trim().length > 0) {
      codeSimilarity = CodeSimilarityEngine.compare(code, referenceCode, language);
      codeSimScore = codeSimilarity.similarityScore;
      if (codeSimScore > 50) {
        explanations.push(`Structural similarity matching of ${codeSimScore}% with reference solution.`);
      }
    }

    // 2. AI Code Generation Scan
    if (code && code.trim().length > 0) {
      aiDetector = AIDetector.analyze(code, language);
      aiScore = aiDetector.aiLikelihoodScore;
      if (aiScore > 50) {
        explanations.push(`AI code generation traits detected (confidence: ${aiScore}%).`);
      }
    }

    // 3. Behavioral Answer Scan
    if (verbalAnswer && verbalAnswer.trim().length > 0) {
      behavioralSimilarity = BehavioralSimilarityEngine.analyze(verbalAnswer);
      behavioralScore = behavioralSimilarity.similarityScore;
      if (behavioralScore > 50) {
        explanations.push(`Behavioral response overlaps ${behavioralScore}% with known cheat sheets.`);
      }
    }

    // Aggregate overall plagiarism score (take the maximum risk/confidence indicator)
    const overallScore = Math.max(codeSimScore, aiScore, behavioralScore);

    // Determine risk category
    let overallRisk: "Low" | "Medium" | "High" = "Low";
    if (overallScore >= 70) {
      overallRisk = "High";
    } else if (overallScore >= 35) {
      overallRisk = "Medium";
    }

    let explanation = "";
    if (explanations.length > 0) {
      explanation = `Risk is ${overallRisk} (${overallScore}/100). Flagged findings: ` + explanations.join(" ");
    } else {
      explanation = "No plagiarism or AI-assistance flags triggered. Code and responses appear original.";
    }

    return {
      overallRisk,
      overallScore,
      codeSimilarity,
      aiDetector,
      behavioralSimilarity,
      explanation,
      scannedAt: new Date().toISOString()
    };
  }
}
