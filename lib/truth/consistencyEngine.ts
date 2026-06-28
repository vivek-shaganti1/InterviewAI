export interface ConsistencyReport {
  consistencyScore: number; // 0 to 100
  contradictions: string[];
}

export class ConsistencyEngine {
  /**
   * Evaluates the semantic alignment and consistency between candidate answers and follow-ups.
   */
  static analyze(
    q1: string,
    a1: string,
    q2: string,
    a2: string
  ): ConsistencyReport {
    const contradictions: string[] = [];
    const lowerA1 = a1.toLowerCase();
    const lowerA2 = a2.toLowerCase();

    // Heuristics for contradictions
    // Rule 1: Tech experience claim vs deflection
    const claimKeywords = ["expert", "proficient", "extensive", "built", "implemented", "scaled", "designed", "years of experience"];
    const deflectKeywords = ["never actually", "don't know", "not sure", "only read", "someone else", "forgot", "haven't done", "no direct experience"];

    const hasClaim = claimKeywords.some(w => lowerA1.includes(w));
    const hasDeflect = deflectKeywords.some(w => lowerA2.includes(w));

    if (hasClaim && hasDeflect) {
      contradictions.push(
        `Initial answer claimed proficiency/design experience, but follow-up response deflected or admitted lack of direct hands-on implementation.`
      );
    }

    // Rule 2: Loop / search efficiency claim contradiction
    if (lowerA1.includes("binary search") || lowerA1.includes("o(log n)")) {
      if (lowerA2.includes("linear scan") || lowerA2.includes("loop through every element") || lowerA2.includes("o(n) search")) {
        contradictions.push(
          `Initial answer claimed O(log N) binary search strategy, but follow-up execution proposed an O(N) linear iteration.`
        );
      }
    }

    // Rule 3: Database scale claims vs deflection
    if (lowerA1.includes("shard") || lowerA1.includes("partition")) {
      if (lowerA2.includes("single database instance") || lowerA2.includes("never setup sharding") || lowerA2.includes("don't know sharding key")) {
        contradictions.push(
          `Claimed sharding/partition scaling knowledge, but follow-up answers revealed lack of sharding key selection principles.`
        );
      }
    }

    // Rule 4: Team leadership claims vs junior deflection
    if (lowerA1.includes("led the team") || lowerA1.includes("mentor") || lowerA1.includes("leadership")) {
      if (lowerA2.includes("junior") || lowerA2.includes("just followed instructions") || lowerA2.includes("no mentoring experience")) {
        contradictions.push(
          `Claimed leadership/mentoring roles, but follow-up answer described working solely as a task follower with no junior guidance experience.`
        );
      }
    }

    // Calculate score based on contradictions count
    const score = Math.max(0, 100 - contradictions.length * 30);

    return {
      consistencyScore: score,
      contradictions
    };
  }
}
