export interface ResumeVerificationReport {
  verificationScore: number; // 0 to 100
  deficits: string[];
}

export interface EvaluationItem {
  skillId: string;
  technicalScore: number; // 0 to 10
}

export class ResumeVerificationEngine {
  /**
   * Cross-references skills listed on the candidate's resume with actual scores obtained during the interview.
   */
  static verify(
    resumeSkills: string[],
    evaluations: EvaluationItem[]
  ): ResumeVerificationReport {
    const deficits: string[] = [];

    if (!resumeSkills || resumeSkills.length === 0 || !evaluations || evaluations.length === 0) {
      return {
        verificationScore: 100,
        deficits: []
      };
    }

    // Map resume skills to normalized strings for easy matching
    const normalizedResume = resumeSkills.map(s => s.toLowerCase().trim().replace(/_/g, " "));

    // Group evaluations by skillId and compute average scores
    const skillScores: Record<string, { total: number; count: number }> = {};
    for (const e of evaluations) {
      const normalizedSkillId = e.skillId.toLowerCase().replace(/_/g, " ");
      if (!skillScores[normalizedSkillId]) {
        skillScores[normalizedSkillId] = { total: 0, count: 0 };
      }
      // Drizzle score is usually 0-10, scale to 0-100
      skillScores[normalizedSkillId].total += e.technicalScore * 10;
      skillScores[normalizedSkillId].count++;
    }

    // Compare claims to actual performance
    for (const resumeSkill of normalizedResume) {
      // Find matching evaluated skill
      const matchKey = Object.keys(skillScores).find(k => 
        k.includes(resumeSkill) || resumeSkill.includes(k)
      );

      if (matchKey) {
        const stats = skillScores[matchKey];
        const avgScore = stats.total / stats.count;

        // If candidate scored below 50% on a skill they explicitly claimed on their resume, flag it
        if (avgScore < 50) {
          const originalSkillName = resumeSkill.charAt(0).toUpperCase() + resumeSkill.slice(1);
          deficits.push(
            `Resume claimed expertise in "${originalSkillName}", but candidate scored ${Math.round(avgScore)}/100 on related technical questions.`
          );
        }
      }
    }

    const verificationScore = Math.max(0, 100 - deficits.length * 20);

    return {
      verificationScore,
      deficits
    };
  }
}
