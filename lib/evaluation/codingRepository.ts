export interface CodingProblem {
  title: string;
  description: string;
  difficulty: "Easy" | "Medium" | "Hard";
  category: "Arrays" | "Strings" | "HashMaps" | "Trees" | "Graphs" | "DP" | "Backend" | "System Design" | "AI Engineering" | "Database" | "API Design";
  visibleTestCases: Array<{ input: string; output: string }>;
  hiddenTestCases: Array<{ input: string; output: string }>;
}

export function getCodingQuestion(difficulty: string, category: string, sessionId?: string): CodingProblem {
  const seed = sessionId || "default_session_seed_value";
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash % 500) + 1; // 1 to 500

  const categoryTemplates: Record<string, { desc: string; input: string; output: string }> = {
    Arrays: {
      desc: `Implement search and retrieval algorithms for Array sequence #${index}. Find subsets satisfying constraints.`,
      input: `[1, 2, 3, 4], target=${index}`,
      output: `[0, ${index % 3}]`
    },
    Strings: {
      desc: `Parse, validate, or transform string buffer #${index} under strict lexicographical constraints.`,
      input: `"buffer_input_${index}"`,
      output: `"output_${index}"`
    },
    HashMaps: {
      desc: `Implement high-throughput caching or index mapping for unique keys under problem condition #${index}.`,
      input: `keys: ["a","b"], values: [1, ${index}]`,
      output: `{"b": ${index}}`
    },
    Trees: {
      desc: `Traverse or balance a hierarchical search structure containing node value limits matching parameter #${index}.`,
      input: `[root, null, ${index}]`,
      output: `${index}`
    },
    Graphs: {
      desc: `Calculate shortest paths or detect cycle boundaries in a network graph routing setup #${index}.`,
      input: `nodes: ${index}, edges: ${index + 2}`,
      output: `true`
    },
    DP: {
      desc: `Optimize multi-stage state transitions using memoization for dynamic sequence variation #${index}.`,
      input: `${index % 20 + 5}`,
      output: `${(index % 20) * 10}`
    },
    Backend: {
      desc: `Design concurrency handling or stream processing pipelines for client load #${index}.`,
      input: `concurrency: ${index % 10 + 1}`,
      output: `success`
    },
    "System Design": {
      desc: `Implement components for high-availability systems managing up to ${index * 1000} concurrent users.`,
      input: `capacity: ${index * 10}`,
      output: `healthy`
    },
    "AI Engineering": {
      desc: `Build automated prompt routing or similarity search indices for vector database embedding range #${index}.`,
      input: `vectors: [[0.1, 0.9], [0.5, ${index / 500}]]`,
      output: `similarity_index: 0.82`
    },
    Database: {
      desc: `Optimize query indexing and transactions for multi-tenant database partitioning model #${index}.`,
      input: `tenant_id: ${index}, table: "users"`,
      output: `indexed`
    },
    "API Design": {
      desc: `Construct RESTful endpoints or GraphQL payloads managing schema serialization #${index}.`,
      input: `endpoint: "/api/v1/resource/${index}"`,
      output: `200_OK`
    }
  };

  const currentCategory = (categoryTemplates[category] ? category : "Arrays");
  const template = categoryTemplates[currentCategory];

  const diffNormalized = (["Easy", "Medium", "Hard"].includes(difficulty) ? difficulty : "Medium") as "Easy" | "Medium" | "Hard";

  return {
    title: `${diffNormalized} ${currentCategory} Challenge #${index}`,
    description: `This is a deterministically generated dynamic challenge in the golden repository.\n\nDescription: ${template.desc}\n\nTask: Return standard output satisfying target parameters.`,
    difficulty: diffNormalized,
    category: currentCategory as any,
    visibleTestCases: [{ input: template.input, output: template.output }],
    hiddenTestCases: [{ input: template.input, output: template.output }]
  };
}
