import { db } from "@/lib/db/adapters/postgres";
import { agentMemories, hiringDecisions, candidates, candidateResumes, interviewSessions } from "@/lib/db/schema";
import { eq, and, inArray } from "drizzle-orm";

export interface RecruiterOverrideMemory {
  id: string;
  sessionId: string;
  candidateId: string;
  recruiterId: string;
  category: string;
  originalScore: number;
  overrideScore: number;
  delta: number;
  reason: string;
  timestamp: string;
}

export interface CalibrationHistoryMemory {
  profile: string;
  weights: Record<string, number>;
  updatedBy: string;
  timestamp: string;
}

export interface RolePreferenceMemory {
  minTechnicalScore?: number;
  minCodingScore?: number;
  keySkills?: string[];
}

export interface SuccessfulPatternMemory {
  role: string;
  averageOverallScore: number;
  topSkills: string[];
  successfulCommonSkills: string[];
}

export interface GraphNode {
  id: string;
  type: "skill" | "role" | "outcome";
  label: string;
  count?: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  weight: number;
  relation: string;
}

export interface HiringPatternGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface OrganizationMemoryData {
  hiredCandidates: string[];
  rejectedCandidates: string[];
  recruiterOverrides: RecruiterOverrideMemory[];
  calibrationHistory: CalibrationHistoryMemory[];
  rolePreferences: Record<string, RolePreferenceMemory>;
  successfulInterviewPatterns: Record<string, SuccessfulPatternMemory>;
  hiringPatternGraph: HiringPatternGraph;
  memoryVectors: Record<string, number[]>; // Cosine similarity reference vectors
}

const DEFAULT_MEMORY: OrganizationMemoryData = {
  hiredCandidates: [],
  rejectedCandidates: [],
  recruiterOverrides: [],
  calibrationHistory: [],
  rolePreferences: {},
  successfulInterviewPatterns: {},
  hiringPatternGraph: { nodes: [], edges: [] },
  memoryVectors: {}
};

export class OrganizationMemory {
  /**
   * Retrieves organization-scoped memory structure. Initializes if missing.
   */
  static async getMemory(organizationId: string): Promise<OrganizationMemoryData> {
    if (!db) return DEFAULT_MEMORY;

    try {
      const records = await db
        .select()
        .from(agentMemories)
        .where(
          and(
            eq(agentMemories.organizationId, organizationId),
            eq(agentMemories.agentName, "organization_memory")
          )
        )
        .limit(1);

      if (records.length > 0) {
        const mem = records[0].memoryData as any;
        return {
          hiredCandidates: mem.hiredCandidates || [],
          rejectedCandidates: mem.rejectedCandidates || [],
          recruiterOverrides: mem.recruiterOverrides || [],
          calibrationHistory: mem.calibrationHistory || [],
          rolePreferences: mem.rolePreferences || {},
          successfulInterviewPatterns: mem.successfulInterviewPatterns || {},
          hiringPatternGraph: mem.hiringPatternGraph || { nodes: [], edges: [] },
          memoryVectors: mem.memoryVectors || {}
        };
      }

      // Initialize default organization memory
      await db.insert(agentMemories).values({
        organizationId,
        agentName: "organization_memory",
        memoryData: DEFAULT_MEMORY
      });

      return DEFAULT_MEMORY;
    } catch (e) {
      console.error("[OrganizationMemory getMemory Error]:", e);
      return DEFAULT_MEMORY;
    }
  }

  /**
   * Saves organization memory structure back to the database.
   */
  static async saveMemory(organizationId: string, data: OrganizationMemoryData): Promise<boolean> {
    if (!db) return false;

    try {
      const records = await db
        .select({ id: agentMemories.id })
        .from(agentMemories)
        .where(
          and(
            eq(agentMemories.organizationId, organizationId),
            eq(agentMemories.agentName, "organization_memory")
          )
        )
        .limit(1);

      if (records.length > 0) {
        await db
          .update(agentMemories)
          .set({
            memoryData: data,
            updatedAt: new Date()
          })
          .where(eq(agentMemories.id, records[0].id));
      } else {
        await db.insert(agentMemories).values({
          organizationId,
          agentName: "organization_memory",
          memoryData: data
        });
      }
      return true;
    } catch (e) {
      console.error("[OrganizationMemory saveMemory Error]:", e);
      return false;
    }
  }

  /**
   * Records a candidate who got hired.
   */
  static async storeHiredCandidate(organizationId: string, candidateId: string): Promise<boolean> {
    const mem = await this.getMemory(organizationId);
    if (!mem.hiredCandidates.includes(candidateId)) {
      mem.hiredCandidates.push(candidateId);
      // Remove from rejected if it was there mistakenly
      mem.rejectedCandidates = mem.rejectedCandidates.filter(id => id !== candidateId);
      return await this.saveMemory(organizationId, mem);
    }
    return true;
  }

  /**
   * Records a candidate who got rejected.
   */
  static async storeRejectedCandidate(organizationId: string, candidateId: string): Promise<boolean> {
    const mem = await this.getMemory(organizationId);
    if (!mem.rejectedCandidates.includes(candidateId)) {
      mem.rejectedCandidates.push(candidateId);
      // Remove from hired if it was there mistakenly
      mem.hiredCandidates = mem.hiredCandidates.filter(id => id !== candidateId);
      return await this.saveMemory(organizationId, mem);
    }
    return true;
  }

  /**
   * Records a manual recruiter override and recalculates intelligence vectors.
   */
  static async storeRecruiterOverride(
    organizationId: string,
    override: {
      sessionId: string;
      candidateId: string;
      recruiterId: string;
      category: string;
      originalScore: number;
      overrideScore: number;
      delta: number;
      reason: string;
    }
  ): Promise<boolean> {
    const mem = await this.getMemory(organizationId);
    const newOverride: RecruiterOverrideMemory = {
      id: crypto.randomUUID(),
      ...override,
      timestamp: new Date().toISOString()
    };

    mem.recruiterOverrides.push(newOverride);

    // Update recruiter preference vectors (memoryVectors)
    // We maintain a 6-dimensional category average override vector
    // Vector dimensions: [technical, coding, communication, integrity, authenticity, focus]
    const categories = ["technical", "coding", "communication", "integrity", "authenticity", "focus"];
    const currentVector = mem.memoryVectors["average_override"] || [0, 0, 0, 0, 0, 0];
    
    const catIdx = categories.indexOf(override.category.toLowerCase());
    if (catIdx !== -1) {
      // Calculate running average for that specific category override delta
      const catOverrides = mem.recruiterOverrides.filter(o => o.category.toLowerCase() === override.category.toLowerCase());
      const averageDelta = catOverrides.reduce((sum, o) => sum + o.delta, 0) / catOverrides.length;
      currentVector[catIdx] = Math.round(averageDelta * 100) / 100;
    }

    mem.memoryVectors["average_override"] = currentVector;

    return await this.saveMemory(organizationId, mem);
  }

  /**
   * Stores calibration history updates.
   */
  static async storeCalibrationHistory(
    organizationId: string,
    calibration: {
      profile: string;
      weights: Record<string, number>;
      updatedBy: string;
    }
  ): Promise<boolean> {
    const mem = await this.getMemory(organizationId);
    mem.calibrationHistory.push({
      ...calibration,
      timestamp: new Date().toISOString()
    });
    return await this.saveMemory(organizationId, mem);
  }

  /**
   * Stores preferences for specific hiring roles.
   */
  static async storeRolePreference(
    organizationId: string,
    roleName: string,
    prefs: RolePreferenceMemory
  ): Promise<boolean> {
    const mem = await this.getMemory(organizationId);
    mem.rolePreferences[roleName] = {
      ...mem.rolePreferences[roleName],
      ...prefs
    };
    return await this.saveMemory(organizationId, mem);
  }

  /**
   * Learns hiring patterns and builds a structural graph based on actual database evidence.
   */
  static async learnHiringPatterns(organizationId: string): Promise<OrganizationMemoryData> {
    const mem = await this.getMemory(organizationId);
    if (!db) return mem;

    try {
      // 1. Fetch completed decisions for this organization
      const decisions = await db
        .select()
        .from(hiringDecisions)
        .where(eq(hiringDecisions.organizationId, organizationId));

      if (decisions.length === 0) return mem;

      // Group candidate IDs by hiring outcome
      const hiredIds = decisions
        .filter(d => d.decision.toLowerCase().includes("hire"))
        .map(d => d.candidateId);
      
      const rejectedIds = decisions
        .filter(d => d.decision.toLowerCase().includes("reject") || d.decision.toLowerCase().includes("no hire"))
        .map(d => d.candidateId);

      mem.hiredCandidates = Array.from(new Set([...mem.hiredCandidates, ...hiredIds]));
      mem.rejectedCandidates = Array.from(new Set([...mem.rejectedCandidates, ...rejectedIds]));

      // 2. Fetch candidate resume details to extract skill correlations
      const allCandidateIds = [...mem.hiredCandidates, ...mem.rejectedCandidates];
      if (allCandidateIds.length === 0) return mem;

      const resumes = await db
        .select()
        .from(candidateResumes)
        .where(inArray(candidateResumes.candidateId, allCandidateIds));

      const sessions = await db
        .select()
        .from(interviewSessions)
        .where(eq(interviewSessions.organizationId, organizationId));

      const candidateSkillsMap = new Map<string, string[]>();
      resumes.forEach(r => {
        const skills: string[] = [];
        if (Array.isArray(r.skills)) skills.push(...(r.skills as string[]));
        if (Array.isArray(r.frameworks)) skills.push(...(r.frameworks as string[]));
        if (Array.isArray(r.languages)) skills.push(...(r.languages as string[]));
        if (Array.isArray(r.tools)) skills.push(...(r.tools as string[]));
        
        candidateSkillsMap.set(r.candidateId, skills.map(s => s.toLowerCase()));
      });

      // Count skills frequencies in hired vs rejected candidates
      const skillHires: Record<string, number> = {};
      const skillRejects: Record<string, number> = {};
      const skillCounts: Record<string, number> = {};

      const roleHiredSkills: Record<string, Record<string, number>> = {};
      const roleScores: Record<string, { sum: number; count: number }> = {};

      decisions.forEach(d => {
        const skills = candidateSkillsMap.get(d.candidateId) || [];
        const isHired = d.decision.toLowerCase().includes("hire");
        
        // Find role applied for
        const session = sessions.find(s => s.id === d.sessionId);
        const role = session?.roleAppliedFor || "Software Engineer";

        if (!roleScores[role]) {
          roleScores[role] = { sum: 0, count: 0 };
        }
        roleScores[role].sum += d.confidenceScore || 70;
        roleScores[role].count++;

        skills.forEach(skill => {
          skillCounts[skill] = (skillCounts[skill] || 0) + 1;
          if (isHired) {
            skillHires[skill] = (skillHires[skill] || 0) + 1;

            if (!roleHiredSkills[role]) {
              roleHiredSkills[role] = {};
            }
            roleHiredSkills[role][skill] = (roleHiredSkills[role][skill] || 0) + 1;
          } else {
            skillRejects[skill] = (skillRejects[skill] || 0) + 1;
          }
        });
      });

      // 3. Build hiring pattern graph nodes and edges
      const nodes: GraphNode[] = [];
      const edges: GraphEdge[] = [];

      // Add Outcomes nodes
      nodes.push({ id: "outcome_hire", type: "outcome", label: "Hire", count: mem.hiredCandidates.length });
      nodes.push({ id: "outcome_reject", type: "outcome", label: "Reject", count: mem.rejectedCandidates.length });

      // Add top skills (e.g. skills occurring at least once in hired candidates)
      const sortedHiredSkills = Object.entries(skillHires)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 30); // Keep top 30 skills for readability in graphs

      sortedHiredSkills.forEach(([skill, count]) => {
        nodes.push({ id: `skill_${skill}`, type: "skill", label: skill.toUpperCase(), count });
        edges.push({
          source: `skill_${skill}`,
          target: "outcome_hire",
          weight: count,
          relation: "correlates_with_hiring"
        });

        const rejectCount = skillRejects[skill] || 0;
        if (rejectCount > 0) {
          edges.push({
            source: `skill_${skill}`,
            target: "outcome_reject",
            weight: rejectCount,
            relation: "correlates_with_rejection"
          });
        }
      });

      // Add Roles and Role -> Skill edges
      Object.keys(roleScores).forEach(role => {
        const cleanRoleId = `role_${role.toLowerCase().replace(/[^a-z0-9]/g, "_")}`;
        const hiredCount = decisions.filter(d => {
          const s = sessions.find(sess => sess.id === d.sessionId);
          return s?.roleAppliedFor === role && d.decision.toLowerCase().includes("hire");
        }).length;

        nodes.push({ id: cleanRoleId, type: "role", label: role, count: hiredCount });

        // Get top skills for this role
        const topRoleSkills = Object.entries(roleHiredSkills[role] || {})
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5);

        topRoleSkills.forEach(([skill, count]) => {
          edges.push({
            source: cleanRoleId,
            target: `skill_${skill}`,
            weight: count,
            relation: "requires_competency"
          });
        });

        // Set Successful Interview Patterns
        const avgScore = Math.round(roleScores[role].sum / roleScores[role].count);
        mem.successfulInterviewPatterns[role] = {
          role,
          averageOverallScore: avgScore,
          topSkills: topRoleSkills.map(([s]) => s.toUpperCase()),
          successfulCommonSkills: Object.entries(roleHiredSkills[role] || {})
            .filter(([_, c]) => c >= Math.ceil(hiredCount * 0.5)) // Present in >= 50% of hired candidates
            .map(([s]) => s.toUpperCase())
        };
      });

      mem.hiringPatternGraph = { nodes, edges };

      // Update memory vectors with top skill frequencies
      // Useful for similarity calculations (relevance profile)
      const idealProfileVector: number[] = [];
      const topSkillsList = sortedHiredSkills.map(([s]) => s);
      topSkillsList.forEach((skill, idx) => {
        idealProfileVector[idx] = skillHires[skill] / (mem.hiredCandidates.length || 1);
      });
      mem.memoryVectors["ideal_skills_profile"] = idealProfileVector;

      // Save to database
      await this.saveMemory(organizationId, mem);
    } catch (e) {
      console.error("[OrganizationMemory learnHiringPatterns Error]:", e);
    }

    return mem;
  }
}
