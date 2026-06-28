export interface SkillMasteryNode {
  skillId: string;
  masteryScore: number; // 0-100
  confidenceInterval: number; // 0-100
  evaluatedQuestionsCount: number;
}

export class OutcomeGraph {
  /**
   * Translates raw evaluations into skill mastery progression updates.
   */
  static computeSkillMastery(
    evaluations: Array<{ question: string; technicalScore: number; communicationScore: number }>,
    skillMappings: Record<string, string> // maps question patterns/ids to skillId
  ): SkillMasteryNode[] {
    const skillAverages: Record<string, { totalScore: number; count: number }> = {};

    for (const e of evaluations) {
      // Find matching skill from mappings or default by keyword check
      let skillId = "arrays";
      for (const [key, value] of Object.entries(skillMappings)) {
        if (e.question.toLowerCase().includes(key.toLowerCase())) {
          skillId = value;
          break;
        }
      }

      if (!skillAverages[skillId]) {
        skillAverages[skillId] = { totalScore: 0, count: 0 };
      }
      
      // Map 0-10 scores to 0-100 scale
      skillAverages[skillId].totalScore += e.technicalScore * 10;
      skillAverages[skillId].count++;
    }

    return Object.entries(skillAverages).map(([skillId, meta]) => {
      const avg = Math.round(meta.totalScore / meta.count);
      
      // Calculate confidence interval based on count of questions
      // More questions = higher confidence (lower interval variance)
      const confidence = Math.min(100, Math.round(50 + (meta.count * 15)));

      return {
        skillId,
        masteryScore: avg,
        confidenceInterval: confidence,
        evaluatedQuestionsCount: meta.count
      };
    });
  }
}
