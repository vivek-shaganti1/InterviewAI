export class PercentileEngine {
  /**
   * Calculates the percentile of a score in a cohort.
   * Percentile = (Count of scores below target + 0.5 * Count of scores equal to target) / Total count * 100
   */
  static calculatePercentile(cohortScores: number[], targetScore: number): number {
    if (!cohortScores || cohortScores.length === 0) {
      return 100.0;
    }
    
    let belowCount = 0;
    let equalCount = 0;
    
    for (const score of cohortScores) {
      if (score < targetScore) {
        belowCount++;
      } else if (score === targetScore) {
        equalCount++;
      }
    }
    
    const percentile = ((belowCount + 0.5 * equalCount) / cohortScores.length) * 100;
    return parseFloat(percentile.toFixed(1));
  }

  /**
   * Returns a human-readable percentile cohort group string.
   */
  static getCohortBand(percentile: number): string {
    if (percentile >= 99.0) return "Top 1%";
    if (percentile >= 95.0) return "Top 5%";
    if (percentile >= 90.0) return "Top 10%";
    if (percentile >= 75.0) return "Top 25%";
    if (percentile >= 50.0) return "Top 50%";
    return "Top 100%";
  }
}
