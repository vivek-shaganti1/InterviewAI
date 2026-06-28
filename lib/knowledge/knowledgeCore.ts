import { SkillGraph, SkillNode } from "./skillGraph";
import { RoleGraph, RoleNode } from "./roleGraph";
import { QuestionGraph, GraphQuestion } from "./questionGraph";

export interface InterviewBlueprint {
  roleId: string;
  candidateId: string;
  competencyMap: Record<string, number>; // skillId -> mastery score
  missingCompetencies: string[]; // list of skillIds
  questions: {
    warmup: GraphQuestion[];     // 1 question
    technical: GraphQuestion[];  // 3 questions
    behavioral: GraphQuestion[]; // 2 questions
    coding: GraphQuestion[];     // 2 questions
    followups: GraphQuestion[];  // 2 questions
  };
}

export class KnowledgeCore {
  /**
   * Resolves the candidate competency map by performing keyword matching
   * between the candidate's resume/details and the 500+ skill graph nodes.
   */
  static resolveCompetencyMap(resumeText: string): Record<string, number> {
    const map: Record<string, number> = {};
    const normalizedResume = resumeText.toLowerCase();

    // Initialize graphs
    SkillGraph.initialize();
    const allSkills = SkillGraph.getAllSkills();

    for (const skill of allSkills) {
      const skillNameLower = skill.name.toLowerCase();
      const skillIdLower = skill.id.toLowerCase().replace(/_/g, " ");

      // Check if resume contains either the skill name or skill id
      if (normalizedResume.includes(skillNameLower) || normalizedResume.includes(skillIdLower)) {
        // Deterministically assign mastery score based on where the term occurs
        // and string length of skill name as a simple pseudorandom seed (65 - 95 range)
        const score = 65 + (skillNameLower.length % 31);
        map[skill.id] = score;

        // Also recursively add prerequisites with a slightly lower score if they aren't already matched
        const prereqs = SkillGraph.getPrerequisitesRecursive(skill.id);
        for (const pId of prereqs) {
          if (!map[pId]) {
            map[pId] = Math.max(50, score - 15);
          }
        }
      } else {
        map[skill.id] = 0;
      }
    }

    return map;
  }

  /**
   * Identifies skills required or recommended for a role that the candidate lacks
   * (mastery score below 60).
   */
  static resolveMissingCompetencies(roleId: string, competencyMap: Record<string, number>): string[] {
    RoleGraph.initialize();
    const role = RoleGraph.getRole(roleId);
    if (!role) return [];

    const neededSkills = Array.from(new Set([...role.requiredSkills, ...role.recommendedSkills]));
    const missing: string[] = [];

    for (const skillId of neededSkills) {
      const score = competencyMap[skillId] || 0;
      if (score < 60) {
        missing.push(skillId);
      }
    }

    return missing;
  }

  /**
   * Deterministically generates a 10-question traversable interview blueprint.
   */
  static generateBlueprint(candidateId: string, roleId: string, resumeText: string): InterviewBlueprint {
    SkillGraph.initialize();
    RoleGraph.initialize();
    QuestionGraph.initialize();

    const competencyMap = this.resolveCompetencyMap(resumeText);
    const missingCompetencies = this.resolveMissingCompetencies(roleId, competencyMap);

    const role = RoleGraph.getRole(roleId);
    const difficultyProfile = role?.difficultyProfile || "Medium";

    // Convert difficulty profile to standard Easy/Medium/Hard for questions
    const targetDifficulty: "Easy" | "Medium" | "Hard" = 
      difficultyProfile === "Expert" || difficultyProfile === "Hard" ? "Hard" :
      difficultyProfile === "Medium" ? "Medium" : "Easy";

    // Track used question IDs to ensure uniqueness across the blueprint
    const usedQuestionIds = new Set<string>();

    const getUniqueQuestion = (
      skillId: string,
      diff: "Easy" | "Medium" | "Hard",
      seedVal: number
    ): GraphQuestion | null => {
      for (let offset = 0; offset < 20; offset++) {
        const q = QuestionGraph.getQuestion(skillId, diff, seedVal + offset);
        if (q && !usedQuestionIds.has(q.id)) {
          usedQuestionIds.add(q.id);
          return q;
        }
      }
      return null;
    };

    // Deterministic seed based on candidate ID + role ID
    const combinedString = `${candidateId}_${roleId}`;
    let seed = 0;
    for (let i = 0; i < combinedString.length; i++) {
      seed += combinedString.charCodeAt(i);
    }

    // 1. Warmup (1 question): Easy difficulty, chosen from candidate's strong skills (score >= 60)
    //    or a general prerequisite skill if none are strong.
    const strongSkills = Object.entries(competencyMap)
      .filter(([_, score]) => score >= 60)
      .map(([skillId]) => skillId);
    
    const warmupSkill = strongSkills.length > 0
      ? strongSkills[seed % strongSkills.length]
      : "caching"; // fallback

    const warmupQuestion = getUniqueQuestion(warmupSkill, "Easy", seed);
    const warmup: GraphQuestion[] = warmupQuestion ? [warmupQuestion] : [];

    // 2. Technical (3 questions): Medium/Hard difficulty, covering the role's required skills.
    const roleReqSkills = role?.requiredSkills || ["caching", "databases"];
    const technical: GraphQuestion[] = [];
    for (let i = 0; i < 3; i++) {
      const skillId = roleReqSkills[(seed + i) % roleReqSkills.length];
      const q = getUniqueQuestion(skillId, targetDifficulty, seed + i);
      if (q) {
        technical.push(q);
      }
    }

    // 3. Behavioral (2 questions): Behavioral category, from skills like leadership, conflict_resolution, mentorship.
    const behavioralSkills = ["leadership", "conflict_resolution", "mentorship"];
    const behavioral: GraphQuestion[] = [];
    for (let i = 0; i < 2; i++) {
      const skillId = behavioralSkills[(seed + i) % behavioralSkills.length];
      // Behavioral questions are usually Medium/Hard
      const q = getUniqueQuestion(skillId, "Medium", seed + i);
      if (q) {
        behavioral.push(q);
      }
    }

    // 4. Coding (2 questions): Coding category, from skills like arrays, strings, binary_search, graphs, dfs_bfs, shortest_path.
    const codingSkills = ["arrays", "strings", "binary_search", "graphs", "dfs_bfs", "shortest_path"];
    const coding: GraphQuestion[] = [];
    // Prefer coding skills required by the role, otherwise general ones
    const roleCodingSkills = roleReqSkills.filter(s => {
      const sk = SkillGraph.getSkill(s);
      return sk?.category === "Coding";
    });
    const activeCodingPool = roleCodingSkills.length > 0 ? roleCodingSkills : codingSkills;

    for (let i = 0; i < 2; i++) {
      const skillId = activeCodingPool[(seed + i) % activeCodingPool.length];
      const q = getUniqueQuestion(skillId, targetDifficulty, seed + i);
      if (q) {
        coding.push(q);
      }
    }

    // 5. Followups (2 questions): Targeting missing competencies or deeper areas of required skills.
    const followups: GraphQuestion[] = [];
    const followupPool = missingCompetencies.length > 0 ? missingCompetencies : roleReqSkills;
    for (let i = 0; i < 2; i++) {
      const skillId = followupPool[(seed + i) % followupPool.length];
      // Follow-ups explore deeply, so target Hard if possible
      const q = getUniqueQuestion(skillId, "Hard", seed + i);
      if (q) {
        followups.push(q);
      }
    }

    return {
      roleId,
      candidateId,
      competencyMap,
      missingCompetencies,
      questions: {
        warmup,
        technical,
        behavioral,
        coding,
        followups
      }
    };
  }
}
