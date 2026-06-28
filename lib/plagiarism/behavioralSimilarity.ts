export interface BehavioralSimilarityResult {
  similarityScore: number; // 0 to 100
  matchedCheatSheetId: string | null;
  explanation: string;
}

export class BehavioralSimilarityEngine {
  private static CHEAT_SHEETS = [
    {
      id: "behavioral_conflict_synergy",
      text: "I am a strong believer in team synergy. When conflict arises, I first try to listen to the other person's perspective. I arrange a one-on-one meeting to discuss our viewpoints calmly and constructively, focusing on finding a compromise that aligns with our business objectives rather than proving who is right."
    },
    {
      id: "behavioral_tight_deadline_delegation",
      text: "In my last role, I was responsible for leading a team of engineers. We faced a very tight deadline due to a sudden change in product requirements. To ensure success, I assessed each engineer's core strengths, delegated tasks accordingly, and set up daily standups to unblock any issues immediately."
    },
    {
      id: "technical_redis_caching",
      text: "To optimize caching, I set up a Redis cluster with a master-replica topology. I configured the maxmemory-policy to volatile-lru to ensure expired keys are evicted first, and set up an appropriate TTL strategy on all high-traffic endpoints to alleviate database pressure."
    },
    {
      id: "technical_sharding_hotspot",
      text: "When a sharding hotspot occurs, the first action is to analyze the sharding key cardinality. I recommend using a compound sharding key that combines tenant ID and a hashed timestamp, preventing range-based write concentration on any single database shard."
    },
    {
      id: "behavioral_mentorship_success",
      text: "Mentoring junior engineers is one of my passions. I set up weekly one-on-one sessions, establish clear, achievable milestones, and pair program with them on complex tasks. This builds their confidence and helps them integrate into the codebase much faster."
    }
  ];

  /**
   * Helper to extract word N-grams from a text string.
   */
  private static getNGrams(text: string, n: number): Set<string> {
    const words = text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .split(/\s+/)
      .filter(w => w.length > 0);

    const ngrams = new Set<string>();
    for (let i = 0; i <= words.length - n; i++) {
      const ngram = words.slice(i, i + n).join(" ");
      ngrams.add(ngram);
    }
    return ngrams;
  }

  /**
   * Computes Jaccard Similarity between two sets of N-grams.
   */
  private static jaccardSimilarity(setA: Set<string>, setB: Set<string>): number {
    if (setA.size === 0 || setB.size === 0) return 0;
    
    let intersectionCount = 0;
    for (const item of setA) {
      if (setB.has(item)) {
        intersectionCount++;
      }
    }
    const unionSize = setA.size + setB.size - intersectionCount;
    return intersectionCount / unionSize;
  }

  /**
   * Compares an answer against known templates using Bi-grams and Tri-grams.
   */
  static analyze(answerText: string): BehavioralSimilarityResult {
    if (!answerText || answerText.trim().length < 15) {
      return {
        similarityScore: 0,
        matchedCheatSheetId: null,
        explanation: "Answer is too short to perform a reliable behavioral similarity scan."
      };
    }

    let highestScore = 0;
    let matchedId: string | null = null;

    // Extract n-grams for the input text (both bi-grams and tri-grams)
    const inputBigrams = this.getNGrams(answerText, 2);
    const inputTrigrams = this.getNGrams(answerText, 3);

    for (const sheet of this.CHEAT_SHEETS) {
      const sheetBigrams = this.getNGrams(sheet.text, 2);
      const sheetTrigrams = this.getNGrams(sheet.text, 3);

      const bigramSim = this.jaccardSimilarity(inputBigrams, sheetBigrams);
      const trigramSim = this.jaccardSimilarity(inputTrigrams, sheetTrigrams);

      // We average bigram and trigram similarity, weighted slightly towards trigram for exact phrases
      const score = Math.round((bigramSim * 0.4 + trigramSim * 0.6) * 100);
      if (score > highestScore) {
        highestScore = score;
        matchedId = sheet.id;
      }
    }

    // Scale or adjust explanation based on threshold
    let explanation = `Behavioral cheat-sheet match score is ${highestScore}%.`;
    if (highestScore > 60) {
      explanation += ` Critical Match: Candidate answer matches template '${matchedId}' closely. Potential memorized or copypasta response.`;
    } else if (highestScore > 30) {
      explanation += ` Moderate Match: Text contains standard patterns matching template '${matchedId}'.`;
    } else {
      explanation += " No significant matches found against known cheat sheets. Answer is likely authentic.";
    }

    return {
      similarityScore: highestScore,
      matchedCheatSheetId: highestScore > 30 ? matchedId : null,
      explanation
    };
  }
}
