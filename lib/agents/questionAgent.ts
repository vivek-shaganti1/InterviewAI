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
    
    // Strict Validation
    if (!blueprint) {
      throw new Error("QuestionGenerator FATAL: Blueprint is missing.");
    }
    if (!blueprint.jobDescription && !blueprint.roleClassification) {
      throw new Error("QuestionGenerator FATAL: Both Job Description and Role are missing in blueprint.");
    }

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

    console.log(`\n=============================================`);
    console.log(`[PROMPT BUILDER] QuestionGenerator Payload`);
    console.log(`=============================================`);
    console.log(`Role/JD info present: ${!!blueprint.jobDescription || !!blueprint.roleClassification}`);
    console.log(`History Length: ${history.length}`);
    console.log(`Target State: ${targetState}`);
    console.log(`Question Type: ${questionType}`);
    console.log(`Messages:\n`, JSON.stringify(messages, null, 2));
    console.log(`=============================================\n`);

    const responseText = await ModelAbstractionLayer.executeCompletion(messages, {
      responseFormat: "json_object"
    });

    try {
      const parsed = JSON.parse(responseText);
      
      if (!parsed.question_text || parsed.question_text.trim() === "") {
        throw new Error("QuestionGenerator parsed successfully but question_text was empty.");
      }

      return {
        current_state: targetState,
        question_text: parsed.question_text,
        expected_answer_keywords: parsed.expected_answer_keywords || [],
        complexity: parsed.complexity || 5,
        is_follow_up: parsed.is_follow_up || false,
        question_type: questionType,
        coding_metadata: codingMetadata
      };
    } catch (err: any) {
      console.error("[QuestionGenerator] Parsing error. Response was:", responseText);
      throw new Error(`Unable to generate interview questions. ${err.message}`);
    }
  });
}
