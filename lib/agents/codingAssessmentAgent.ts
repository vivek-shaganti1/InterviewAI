import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { CodingProblem } from "@/lib/evaluation/codingRepository";

export async function runCodingAssessmentAgent(
  difficulty: "Easy" | "Medium" | "Hard",
  category: string,
  sessionId: string
): Promise<CodingProblem> {
  return await AgentRegistry.runControlledTask("CodingAssessment", async () => {
    // Deterministically generate a question index between 1 and 500 using a hash of the sessionId
    let hash = 0;
    for (let i = 0; i < sessionId.length; i++) {
      hash = sessionId.charCodeAt(i) + ((hash << 5) - hash);
    }
    const questionIndex = Math.abs(hash % 500) + 1; // 1 to 500

    // List of templates per category to generate realistic content programmatically
    const categoryTemplates: Record<string, { desc: string; input: string; output: string }> = {
      Arrays: {
        desc: `Implement search and retrieval algorithms for Array sequence #${questionIndex}. Find subsets satisfying constraints.`,
        input: `[1, 2, 3, 4], target=${questionIndex}`,
        output: `[0, ${questionIndex % 3}]`
      },
      Strings: {
        desc: `Parse, validate, or transform string buffer #${questionIndex} under strict lexicographical constraints.`,
        input: `"buffer_input_${questionIndex}"`,
        output: `"output_${questionIndex}"`
      },
      HashMaps: {
        desc: `Implement high-throughput caching or index mapping for unique keys under problem condition #${questionIndex}.`,
        input: `keys: ["a","b"], values: [1, ${questionIndex}]`,
        output: `{"b": ${questionIndex}}`
      },
      Trees: {
        desc: `Traverse or balance a hierarchical search structure containing node value limits matching parameter #${questionIndex}.`,
        input: `[root, null, ${questionIndex}]`,
        output: `${questionIndex}`
      },
      Graphs: {
        desc: `Calculate shortest paths or detect cycle boundaries in a network graph routing setup #${questionIndex}.`,
        input: `nodes: ${questionIndex}, edges: ${questionIndex + 2}`,
        output: `true`
      },
      DP: {
        desc: `Optimize multi-stage state transitions using memoization for dynamic sequence variation #${questionIndex}.`,
        input: `${questionIndex % 20 + 5}`,
        output: `${(questionIndex % 20) * 10}`
      },
      Backend: {
        desc: `Design concurrency handling or stream processing pipelines for client load #${questionIndex}.`,
        input: `concurrency: ${questionIndex % 10 + 1}`,
        output: `success`
      },
      "System Design": {
        desc: `Implement components for high-availability systems managing up to ${questionIndex * 1000} concurrent users.`,
        input: `capacity: ${questionIndex * 10}`,
        output: `healthy`
      },
      "AI Engineering": {
        desc: `Build automated prompt routing or similarity search indices for vector database embedding range #${questionIndex}.`,
        input: `vectors: [[0.1, 0.9], [0.5, ${questionIndex / 500}]]`,
        output: `similarity_index: 0.82`
      },
      Database: {
        desc: `Optimize query indexing and transactions for multi-tenant database partitioning model #${questionIndex}.`,
        input: `tenant_id: ${questionIndex}, table: "users"`,
        output: `indexed`
      },
      "API Design": {
        desc: `Construct RESTful endpoints or GraphQL payloads managing schema serialization #${questionIndex}.`,
        input: `endpoint: "/api/v1/resource/${questionIndex}"`,
        output: `200_OK`
      }
    };

    const template = categoryTemplates[category] || categoryTemplates["Arrays"];

    const title = `${difficulty} ${category} Challenge #${questionIndex}`;
    const description = `This is a deterministically generated dynamic challenge in the golden repository.\n\nDescription: ${template.desc}\n\nTask: Return standard output satisfying target parameters.`;

    return {
      title,
      description,
      difficulty,
      category: category as any,
      visibleTestCases: [{ input: template.input, output: template.output }],
      hiddenTestCases: [{ input: template.input, output: template.output }]
    };
  });
}
