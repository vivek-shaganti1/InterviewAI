import { SkillGraph, SkillNode } from "./skillGraph";

export interface RoleNode {
  id: string;
  title: string;
  requiredSkills: string[];
  recommendedSkills: string[];
  difficultyProfile?: "Easy" | "Medium" | "Hard" | "Expert";
}

export class RoleGraph {
  private static roles: Map<string, RoleNode> = new Map();

  static initialize() {
    if (this.roles.size > 0) return;

    // Seed standard roles
    const seed: [string, RoleNode][] = [
      ["frontend_developer", {
        id: "frontend_developer",
        title: "Frontend Developer",
        requiredSkills: ["arrays", "strings", "caching", "cdn"],
        recommendedSkills: ["leadership"],
        difficultyProfile: "Medium"
      }],
      ["python_developer", {
        id: "python_developer",
        title: "Python Developer",
        requiredSkills: ["arrays", "binary_search", "databases", "indexing"],
        recommendedSkills: ["leadership"],
        difficultyProfile: "Medium"
      }],
      ["ai_engineer", {
        id: "ai_engineer",
        title: "AI Engineer",
        requiredSkills: ["arrays", "binary_search", "graphs", "dfs_bfs"],
        recommendedSkills: ["caching"],
        difficultyProfile: "Hard"
      }],
      ["fullstack_platform_engineer", {
        id: "fullstack_platform_engineer",
        title: "Fullstack Platform Engineer",
        requiredSkills: ["caching", "redis", "databases", "partitioning", "arrays", "leadership"],
        recommendedSkills: ["mentorship", "conflict_resolution"],
        difficultyProfile: "Hard"
      }]
    ];

    for (const [k, v] of seed) {
      this.roles.set(k, v);
    }

    // Programmatically expand to 100+ roles
    const roleBaseTitles = [
      "Software Engineer", "Backend Engineer", "Frontend Engineer", "Data Scientist",
      "AI Engineer", "ML Engineer", "DevOps Engineer", "SRE", "Product Manager",
      "Security Engineer", "Data Engineer", "Blockchain Developer", "Mobile Engineer",
      "Fullstack Developer", "Solutions Architect", "Engineering Manager"
    ];

    const difficultyProfiles: ("Easy" | "Medium" | "Hard" | "Expert")[] = ["Easy", "Medium", "Hard", "Expert"];

    for (let i = 0; i < 110; i++) {
      const baseTitle = roleBaseTitles[i % roleBaseTitles.length];
      const level = Math.floor(i / roleBaseTitles.length) + 1;
      const title = `${baseTitle} Level ${level}`;
      const id = `${baseTitle.toLowerCase().replace(/\s+/g, "_").replace("/", "_")}_level_${level}`;

      if (!this.roles.has(id)) {
        // Link to programmatically generated skills
        const reqIndex1 = i % 50;
        const reqIndex2 = (i + 13) % 50;
        const prefIndex = (i + 27) % 50;

        this.roles.set(id, {
          id,
          title,
          requiredSkills: [
            `frontend_skill_${reqIndex1}`,
            `backend_skill_${reqIndex2}`
          ],
          recommendedSkills: [
            `cloud_skill_${prefIndex}`
          ],
          difficultyProfile: difficultyProfiles[i % difficultyProfiles.length]
        });
      }
    }
  }

  static getRole(id: string): RoleNode | undefined {
    this.initialize();
    const normalized = id.toLowerCase().replace(/\s+/g, "_");
    return this.roles.get(normalized) || Array.from(this.roles.values()).find(r => r.id === id);
  }

  static getRoleSkills(roleId: string): SkillNode[] {
    this.initialize();
    const role = this.getRole(roleId);
    if (!role) return [];
    
    const allSkillIds = Array.from(new Set([...role.requiredSkills, ...role.recommendedSkills]));
    return allSkillIds.map(id => SkillGraph.getSkill(id)).filter((s): s is SkillNode => !!s);
  }

  static getAllRoles(): RoleNode[] {
    this.initialize();
    return Array.from(this.roles.values());
  }
}
