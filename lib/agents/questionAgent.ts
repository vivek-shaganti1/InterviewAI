import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { ModelAbstractionLayer } from "@/lib/orchestration/modelAbstraction";
import { InterviewState, NextQuestion } from "@/lib/orchestration/types";

export async function runQuestionGeneratorAgent(
  targetState: InterviewState,
  calculatedDifficulty: string,
  blueprint: any,
  history: any[],
  personaInstructions: string,
  questionType: "text" | "coding",
  codingMetadata?: any
): Promise<NextQuestion> {
  return await AgentRegistry.runControlledTask("QuestionGenerator", async () => {
    const messages = [
      {
        role: "system",
        content: `${personaInstructions}
        Generate the next single interview question for the candidate.
        Current Phase: ${targetState}
        Question Type: ${questionType}

        Rules per Phase:
        - INTRODUCTION: Greet candidate, align expectations for the role.
        - RESUME: Deep probe projects, strengths, achievements, and address potential weaknesses or tech exaggerations.
        - TECHNICAL: Ask about tech stack implementation details, scenario debugging, and specific trade-offs.
        - SYSTEM_DESIGN: Present architecture scenarios detailing load balancing, databases, queues, replication, caching, and scalability constraints.
        - BEHAVIORAL: Ask scenario-based STAR methodology questions (Situation, Task, Action, Result) regarding conflict, learning, and delivery failures.
        - CODING: Invite candidate to solve the programming challenge presented in the editor panel (keep welcoming, brief).

        Adjust question difficulty to: ${calculatedDifficulty}.
        Output strictly JSON matching this schema:
        {
          "question_text": "Question text here...",
          "expected_answer_keywords": ["keyword1", "keyword2"],
          "complexity": 5,
          "is_follow_up": false
        }
        Do not wrap in markdown.`
      },
      {
        role: "user",
        content: `BLUEPRINT: ${JSON.stringify(blueprint || {})}
                  HISTORY: ${JSON.stringify(history.slice(-3))}`
      }
    ];

    const responseText = await ModelAbstractionLayer.executeCompletion(messages, {
      responseFormat: "json_object"
    });

    try {
      const parsed = JSON.parse(responseText);
      return {
        current_state: targetState,
        question_text: parsed.question_text || "Please describe how you would address this challenge.",
        expected_answer_keywords: parsed.expected_answer_keywords || [],
        complexity: parsed.complexity || 5,
        is_follow_up: parsed.is_follow_up || false,
        question_type: questionType,
        coding_metadata: codingMetadata
      };
    } catch (err) {
      console.error("QuestionGenerator parsing error, fallback used:", err);
      return {
        current_state: targetState,
        question_text: questionType === "coding" ? "Please write your solution in the editor panel." : "Can you explain your approach to system modularity?",
        expected_answer_keywords: ["modularity", "clean code"],
        complexity: 5,
        is_follow_up: false,
        question_type: questionType,
        coding_metadata: codingMetadata
      };
    }
  });
}
