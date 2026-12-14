import { AgentRegistry } from "@/lib/orchestration/agentRegistry";
import { ModelAbstractionLayer } from "@/lib/orchestration/modelAbstraction";
import { InterviewState, NextQuestion } from "@/lib/orchestration/types";

const MAX_LIST_ITEMS = 12;

function asStringArray(value: any, limit = MAX_LIST_ITEMS): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(v => typeof v === "string").slice(0, limit);
}

/**
 * Strips personally identifying information before anything leaves for the model.
 *
 * `JSON.stringify(resumeData)` used to ship the entire candidate_resumes row —
 * including `rawText`, the complete resume with the candidate's name, email,
 * phone number and home address — to the LLM provider on EVERY question
 * generation. Only the structured, job-relevant fields are allowlisted here;
 * anything not named below (contact block, raw text, identifiers, URLs) is
 * dropped rather than filtered, so new PII columns cannot leak by default.
 */
export function sanitizeResumeForPrompt(resumeData: any): Record<string, unknown> {
  if (!resumeData || typeof resumeData !== "object") return {};

  // Supports both the flat candidate_resumes row and the nested
  // CandidateIntelligence shape.
  const profile = (resumeData.candidate_profile && typeof resumeData.candidate_profile === "object")
    ? resumeData.candidate_profile
    : resumeData;

  const projects = Array.isArray(profile.projects) ? profile.projects.slice(0, 8) : [];
  const experience = Array.isArray(profile.experience) ? profile.experience.slice(0, 8) : [];
  const education = Array.isArray(profile.education) ? profile.education.slice(0, 5) : [];

  return {
    skills: asStringArray(profile.skills),
    technologies: asStringArray(profile.technologies),
    frameworks: asStringArray(profile.frameworks),
    languages: asStringArray(profile.languages),
    tools: asStringArray(profile.tools),
    certifications: asStringArray(profile.certifications),
    achievements: asStringArray(profile.achievements),
    // Per-item allowlists: never spread the raw objects.
    projects: projects.map((p: any) => ({
      name: typeof p?.name === "string" ? p.name : (typeof p?.title === "string" ? p.title : ""),
      description: typeof p?.description === "string" ? p.description.slice(0, 600) : "",
      technologies: asStringArray(p?.technologies)
    })),
    experience: experience.map((e: any) => ({
      role: typeof e?.role === "string" ? e.role : (typeof e?.title === "string" ? e.title : ""),
      company: typeof e?.company === "string" ? e.company : "",
      duration: typeof e?.duration === "string" ? e.duration : "",
      highlights: asStringArray(e?.highlights, 5).map(h => h.slice(0, 400))
    })),
    education: education.map((e: any) => ({
      degree: typeof e?.degree === "string" ? e.degree : "",
      field: typeof e?.field === "string" ? e.field : ""
      // institution and year deliberately omitted: identifying, not job-relevant.
    }))
  };
}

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
  evaluations?: any[],
  candidateMemory?: any
): Promise<NextQuestion> {
  // Memory agent output: what the candidate has proven, failed, or claimed
  // suspiciously so far, plus its suggested next strategy. Raw resume text and
  // long transcripts are not repeated here; the compressed profile is enough.
  const memoryForPrompt = candidateMemory
    ? {
        strong_domains: candidateMemory.strong_domains,
        weak_domains: candidateMemory.weak_domains,
        suspicious_domains: candidateMemory.suspicious_domains,
        verified_expertise: candidateMemory.verified_expertise,
        contradiction_history: candidateMemory.contradiction_history,
        next_best_strategy: candidateMemory.next_best_strategy,
        compressed_context: candidateMemory.compressed_context,
      }
    : null;
  // The model only saw the last three turns, so it could re-ask an earlier
  // question. Give it every question asked so far (questions only, short).
  // Compact views of the evaluations and plan. Full evaluation rows carry the
  // whole answer, rubric and evidence; sending them made this single prompt
  // ~5K tokens, most of the free tier's per-minute budget on its own.
  const compactEvaluations = (evaluations ?? []).slice(-3).map((e: any) => ({
    question: typeof e?.question === "string" ? e.question.slice(0, 160) : undefined,
    technical: e?.technicalScore ?? e?.technical_score,
    communication: e?.communicationScore ?? e?.communication_score,
    weaknesses: Array.isArray(e?.weaknesses) ? e.weaknesses.slice(0, 3) : undefined,
  }));
  const blueprintForPrompt = JSON.stringify(blueprint || {}).slice(0, 1800);
  const askedQuestions = history
    .map((h: any) => (typeof h?.question === "string" ? h.question.slice(0, 220) : null))
    .filter(Boolean);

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
        5. For RESUME phase, tie a specific resume project to a JD skill (for example: "Your work on [Specific Project] is close to our need for [Skill from JD]. How would you..."). Vary the opening: never start two questions with the same words as any question in ALREADY ASKED, and do not open with "I saw on your resume".
        6. For TECHNICAL phase: Create a technical scenario bridging their past experience with the company's needs.
        7. For SYSTEM_DESIGN phase: Ask them to architect a system relevant to the company's domain, referencing a scale problem they solved before.
        8. For BEHAVIORAL phase: Ask a STAR methodology question contextualized to the role.
        9. Consider PREVIOUS EVALUATIONS. If the candidate was weak in a previous answer, probe deeper into that area. If they were strong, move to advanced topics.
        10. Follow CANDIDATE MEMORY: target weak_domains and suspicious_domains to verify them, do not re-test verified_expertise, and apply next_best_strategy when it fits the current phase.
        11. The new question must not repeat or closely paraphrase anything in ALREADY ASKED.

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
        content: `JOB DESCRIPTION:\n${jobDescription || "Not provided."}\n\nCANDIDATE RESUME DATA (structured, PII removed):\n${JSON.stringify(sanitizeResumeForPrompt(resumeData))} \n\nPREVIOUS EVALUATIONS:\n${JSON.stringify(compactEvaluations)} \n\nBLUEPRINT:\n${blueprintForPrompt}\n\nCANDIDATE MEMORY:\n${JSON.stringify(memoryForPrompt)}\n\nALREADY ASKED:\n${JSON.stringify(askedQuestions)}\n\nHISTORY:\n${JSON.stringify(history.slice(-3).map((h: any) => ({ question: String(h?.question ?? "").slice(0, 200), answer: String(h?.answer ?? "").slice(0, 600), score: h?.score })))}`
      }
    ];

    // gpt-oss emits reasoning tokens that count against this budget. A measured
    // generation of this exact prompt consumed 631 of the previous 800-token
    // cap, so a slightly longer resume or history truncated the JSON mid-object
    // and silently dropped the interview onto the generic fallback below.
    const runOnce = () => ModelAbstractionLayer.executeCompletion(messages, {
      responseFormat: "json_object",
      // With low reasoning effort (set in groqClient) the JSON fits easily;
      // 2000 reserved a quarter of the per-minute budget per call.
      maxTokens: 1200
    });

    let responseText = "";
    let parsed: any = null;
    for (let attempt = 1; attempt <= 2 && parsed === null; attempt++) {
      try {
        responseText = await runOnce();
        parsed = JSON.parse(responseText);
        if (typeof parsed?.question_text !== "string" || parsed.question_text.trim() === "") {
          throw new Error("Completion contained no question_text");
        }
      } catch (err) {
        console.error(`QuestionGenerator attempt ${attempt} failed:`, err);
        parsed = null;
      }
    }

    try {
      if (parsed === null) throw new Error("QuestionGenerator produced no usable question");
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
      console.error("QuestionGenerator exhausted retries, using grounded fallback:", err);
      // The prompt forbids generic questions, so the fallback must not emit one
      // either. Anchor it to whatever real context we hold before degrading to a
      // phase-appropriate question of last resort.
      const safe = sanitizeResumeForPrompt(resumeData);
      const anchor =
        (safe.projects as any[])?.[0]?.name ||
        (safe.experience as any[])?.[0]?.role ||
        (safe.skills as string[])?.[0] ||
        null;

      // Phase-appropriate last-resort questions. Each is used once: the
      // first unused one wins, so a run of AI failures no longer repeats the
      // same question (a live test got the same text as Q2 and Q4).
      const alreadyAsked = new Set(askedQuestions.map((q: any) => String(q).slice(0, 120)));
      const pickUnused = (options: string[]) =>
        options.find(o => !alreadyAsked.has(o.slice(0, 120))) ?? options[options.length - 1];

      if (targetState === InterviewState.CLOSING) {
        return {
          current_state: targetState,
          question_text: "Thank you for taking the time to interview with us today. Do you have any questions for me about the role, the team, or next steps?",
          expected_answer_keywords: ["questions", "team", "role", "next steps"],
          complexity: 1,
          is_follow_up: false,
          question_type: "text" as const,
          coding_metadata: undefined
        };
      }

      const genericText = pickUnused([
        "Walk me through the most technically demanding system you have owned end to end: the constraint that drove the design, the trade-off you were least comfortable with, and what you would change today.",
        "Tell me about a production incident you helped resolve: how you found the root cause, what you changed, and how you made sure it did not happen again.",
        "Describe how you would design and test an API endpoint that must stay correct under concurrent requests. What failure cases would you plan for?",
        "Tell me about a time you had to make a performance improvement. How did you measure the problem, what did you change, and what was the result?",
      ]);

      const fallbackText = questionType === "coding"
        ? (anchor
            ? `Implement, in the editor panel, a solution to a problem you would have hit while working on ${anchor}: given a stream of records, deduplicate them while preserving first-seen order under a fixed memory budget. State your complexity.`
            : "Implement a function in the editor panel that deduplicates a stream of records while preserving first-seen order under a fixed memory budget. State your time and space complexity.")
        : (anchor
            ? pickUnused([
                `You listed ${anchor}. Walk me through its architecture — the specific trade-off you were least comfortable with, why you chose it, and what you would change to meet the scale this role requires.`,
                genericText,
              ])
            : genericText);

      return {
        current_state: targetState,
        question_text: fallbackText,
        expected_answer_keywords: (safe.skills as string[])?.slice(0, 5) ?? [],
        complexity: 5,
        is_follow_up: false,
        question_type: questionType,
        coding_metadata: codingMetadata
      };
    }
  });
}
