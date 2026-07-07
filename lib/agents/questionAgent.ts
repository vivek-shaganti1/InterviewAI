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
  codingMetadata?: any,
  resumeData?: any,
  jobDescription?: string,
  evaluations?: any[]
): Promise<NextQuestion> {
  return await AgentRegistry.runControlledTask("QuestionGenerator", async () => {
    const messages = [
      {
        role: "system",
        content: `${personaInstructions}
        You are an elite enterprise technical interviewer. Your objective is to generate the next highly personalized interview question.
        
        Current Phase: ${targetState}
        Question Type: ${questionType}
        Difficulty: ${calculatedDifficulty}

        CRITICAL PERSONALIZATION RULES:
        1. You MUST explicitly reference the candidate's specific projects, technologies, or achievements from their RESUME DATA.
        2. You MUST explicitly tie the question to the specific skills and responsibilities in the JOB DESCRIPTION.
        3. NEVER use generic fallback questions (e.g., "Describe a challenging problem") unless the Resume and JD are completely empty.
        4. Do NOT repeat previous questions. Use the HISTORY to create a logical progression or follow-up.
        5. For RESUME phase: "I saw on your resume that you built [Specific Project]. Given that we need [Skill from JD], how would you..."
        6. For TECHNICAL phase: Create a technical scenario bridging their past experience with the company's needs.
        7. For SYSTEM_DESIGN phase: Ask them to architect a system relevant to the company's domain, referencing a scale problem they solved before.
        8. For BEHAVIORAL phase: Ask a STAR methodology question contextualized to the role.
        9. Consider PREVIOUS EVALUATIONS. If the candidate was weak in a previous answer, probe deeper into that area. If they were strong, move to advanced topics.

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
        content: `JOB DESCRIPTION:\n${jobDescription || "Not provided."}\n\nCANDIDATE RESUME DATA:\n${JSON.stringify(resumeData || {})} \n\nPREVIOUS EVALUATIONS:\n${JSON.stringify(evaluations?.slice(-3) || [])} \n\nBLUEPRINT:\n${JSON.stringify(blueprint || {})}\n\nHISTORY:\n${JSON.stringify(history.slice(-3))}`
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
