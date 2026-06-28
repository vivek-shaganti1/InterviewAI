export interface ConfidenceInput {
  answers: string[];
  consistencyScore: number;
  followupScores: number[]; // 0-10 technical scores
  codingScore: number; // 0-100 coding score
}

export interface ConfidenceReport {
  confidenceScore: number; // 0 to 100
  confidenceLevel: "High" | "Medium" | "Low";
}

export class ConfidenceEngine {
  /**
   * Calculates overall technical confidence based on answer depth, consistency, and programming score.
   */
  static compute(input: ConfidenceInput): ConfidenceReport {
    const { answers, consistencyScore, followupScores, codingScore } = input;

    // 1. Answer Depth Score (0-100)
    let totalLength = 0;
    for (const a of answers) {
      totalLength += a.trim().length;
    }
    const avgLength = answers.length > 0 ? totalLength / answers.length : 0;
    // Map avg length to score: 300+ chars -> 100, < 50 -> 30
    const answerDepthScore = Math.min(100, Math.max(30, Math.round((avgLength / 300) * 100)));

    // 2. Follow-up Performance Score (0-100)
    let followupScore = 80; // default if no followups
    if (followupScores.length > 0) {
      const sum = followupScores.reduce((a, b) => a + b, 0);
      // followupScores are 0-10, scale to 0-100
      followupScore = Math.round((sum / followupScores.length) * 10);
    }

    // 3. Weight and sum
    const confidenceScore = Math.round(
      (answerDepthScore * 0.25) +
      (consistencyScore * 0.25) +
      (followupScore * 0.25) +
      (codingScore * 0.25)
    );

    // Determine level
    let confidenceLevel: "High" | "Medium" | "Low" = "Low";
    if (confidenceScore >= 80) {
      confidenceLevel = "High";
    } else if (confidenceScore >= 50) {
      confidenceLevel = "Medium";
    }

    return {
      confidenceScore,
      confidenceLevel
    };
  }
}
