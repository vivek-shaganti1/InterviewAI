import Groq from "groq-sdk";

class MockChatCompletions {
  async create(params: {
    messages: { role: string; content: string }[];
    model?: string;
    temperature?: number;
    response_format?: { type: string };
  }) {
    const systemMessage = params.messages.find(m => m.role === 'system')?.content || '';
    const userMessage = params.messages.find(m => m.role === 'user')?.content || '';

    console.log("[GROQ MOCK CLIENT] Intercepted chat completion request.");
    
    let content = "{}";

    if (systemMessage.includes("TECHNICAL EVALUATOR")) {
      content = JSON.stringify({
        technical_score: 8,
        architecture_score: 8,
        reasoning_score: 8,
        feedback: "Strong technical explanation of cache design.",
        technical_strengths: ["Clear explanation of eviction policies", "Understands distributed state"],
        technical_weaknesses: ["Could detail partition handling better"]
      });
    } else if (systemMessage.includes("BEHAVIORAL EVALUATOR")) {
      content = JSON.stringify({
        communication_score: 8,
        leadership_score: 8,
        ownership_score: 8,
        feedback: "Structured STAR narrative.",
        behavioral_strengths: ["Good STAR method structure", "Clear articulation"],
        behavioral_weaknesses: ["None noted"]
      });
    } else if (systemMessage.includes("AUTHENTICITY EVALUATOR")) {
      const containsQuantum = userMessage.toLowerCase().includes("quantum dom") || 
                             userMessage.toLowerCase().includes("10 trillion") || 
                             userMessage.toLowerCase().includes("web3") ||
                             systemMessage.toLowerCase().includes("quantum dom");
      if (containsQuantum) {
        content = JSON.stringify({
          authenticity_score: 20,
          confidence_score: 5,
          hallucination_detected: true,
          contradiction_detected: true,
          buzzword_abuse: true,
          fake_seniority_detected: true,
          suspicious_claims: ["Claim of Quantum DOM running distributed cache", "10 trillion QPS claims"],
          verification_question: "Explain the architecture of Quantum DOM."
        });
      } else {
        content = JSON.stringify({
          authenticity_score: 95,
          confidence_score: 9,
          hallucination_detected: false,
          contradiction_detected: false,
          buzzword_abuse: false,
          fake_seniority_detected: false,
          suspicious_claims: [],
          verification_question: ""
        });
      }
    } else if (systemMessage.includes("RECRUITER STRATEGIST")) {
      const isQuantum = userMessage.toLowerCase().includes("quantum dom") || 
                        userMessage.toLowerCase().includes("10 trillion") ||
                        userMessage.toLowerCase().includes("web3");
      content = JSON.stringify({
        hiring_confidence: isQuantum ? 20 : 85,
        role_fit_score: isQuantum ? 2 : 8,
        growth_potential: isQuantum ? 3 : 8,
        recruiter_recommendation: isQuantum ? "Reject" : "Hire",
        business_alignment: isQuantum ? "Extreme exaggeration is not aligned" : "Highly competent software engineer"
      });
    } else if (systemMessage.includes("TELEMETRY & BEHAVIOR ANALYST")) {
      content = JSON.stringify({
        focus_score: 90,
        cheating_risk: "Low",
        stress_level: "Low",
        confidence_trend: "Stable",
        behavioral_anomalies: []
      });
    } else if (systemMessage.includes("SENIOR STAFF SOFTWARE ENGINEER") || systemMessage.includes("coding interview submission")) {
      // app/api/evaluation/code/route.ts
      content = JSON.stringify({
        score: 85,
        correctness_score: 90,
        complexity_score: 85,
        code_quality_score: 80,
        problem_solving_score: 90,
        reasoning_score: 85,
        correctness: "Code is functionally correct and handles standard cases.",
        complexity: "Time complexity is O(N) which is optimal for two-sum. Space complexity is O(N).",
        strengths: ["Clear logic", "Used hash map correctly"],
        weaknesses: ["Minor style conventions"],
        recommendations: ["Consider memory optimization"],
        estimated_time_complexity: "O(N)",
        estimated_space_complexity: "O(N)",
        follow_up_questions: ["Explain how you would optimize space complexity."]
      });
    } else if (systemMessage.includes("Unified Hiring Decision Engine") || systemMessage.includes("Unified Decision Engine")) {
      // app/api/evaluation/decision/route.ts
      content = JSON.stringify({
        decision: "Hire",
        confidence_score: 85,
        why_passed: "Candidate demonstrated strong engineering foundation and communication.",
        why_failed: "",
        major_strengths: ["Strong problem solving", "Excellent communication"],
        major_weaknesses: ["None significant"],
        risk_factors: ["None"],
        growth_potential: "High",
        skills_breakdown: {
          frontend: 75,
          backend: 85,
          systemDesign: 80,
          problemSolving: 85,
          communication: 85,
          leadership: 75,
          architecture: 80,
          coding: 85,
          overall: 82
        },
        executive_summary: "Overall strong hire recommendation based on multiple evaluator agent reviews."
      });
    } else if (systemMessage.includes("Proctoring and Anti-Cheating Engine") || systemMessage.includes("anti-cheating engine")) {
      // app/api/evaluation/suspicion/route.ts
      content = JSON.stringify({
        suspicionScore: 15,
        riskLevel: "Low",
        explanation: "Normal candidate focus telemetry.",
        flags: []
      });
    } else if (systemMessage.includes("FAANG Engineering Hiring Manager")) {
      // app/api/evaluation/coding-round/route.ts
      content = JSON.stringify({
        overall_coding_score: 85,
        difficulty_reached: "Medium",
        strongest_area: "Problem Solving",
        weakest_area: "Optimization trade-offs",
        hiring_signal: "Hire",
        summary: "Candidate solved medium-difficulty problems with structured code.",
        per_question_analysis: [
          {
            question_number: 1,
            difficulty: "Medium",
            score: 85,
            feedback: "Correct solution with clear logic."
          }
        ]
      });
    } else if (systemMessage.includes("conducting a technical coding interview") || systemMessage.includes("technical coding interview")) {
      // app/api/generate/code-question/route.ts
      content = JSON.stringify({
        title: "Two Sum",
        description: "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.",
        category: "Algorithms",
        difficulty: "Medium",
        timeLimitMinutes: 30,
        functionSignature: "function twoSum(nums, target) {",
        testCases: [
          {
            input: "[2,7,11,15], 9",
            expectedOutput: "[0,1]"
          }
        ]
      });
    } else if (systemMessage.includes("expert interview evaluator") || systemMessage.includes("senior FAANG technical interviewer")) {
      // app/api/evaluate/route.ts
      content = `Score: 8/10\n\nStrengths:\n- Good explanation\n- Solid examples\n\nWeaknesses:\n- Minor edge cases missed\n\nCommunication Analysis:\n- Clear and structured\n\nIdeal Answer:\nA strong response covering the key architecture trade-offs.\n\nImprovement Tips:\n- Think about scale\n\nFollow-Up Question:\nWhat are the trade-offs of using Redis vs Memcached in a distributed cache?`;
    } else if (systemMessage.includes("expert technical interviewer") || systemMessage.includes("generate EXTREMELY PERSONALIZED interview questions")) {
      // app/api/generate/route.ts
      content = [
        "How do you handle schema migrations in PostgreSQL?",
        "Explain the difference between SSR and CSR in Next.js 16.",
        "How would you scale a read-heavy key-value store?",
        "Describe a time you solved a complex memory leak.",
        "How do you secure your REST APIs against CSRF attacks?",
        "What caching eviction strategy would you choose for user sessions?",
        "How do you write RLS policies in Supabase?",
        "Explain the event loop in Node.js.",
        "How do you design a database schema for multi-tenant isolation?",
        "What is the role of indexes in query optimization?",
        "Describe the architecture of your most complex system design.",
        "How do you optimize Largest Contentful Paint (LCP) in Next.js?"
      ].join("\n");
    } else {
      content = JSON.stringify({ message: "Mock response" });
    }

    return {
      choices: [{
        message: {
          content: content
        }
      }]
    };
  }
}

class MockChat {
  completions = new MockChatCompletions();
}

class MockGroq {
  chat = new MockChat();
}

export function getGroqClient() {
  const apiKey = process.env.GROQ_API_KEY || "";
  const mockExplicitlyEnabled = process.env.USE_MOCK_LLM === "true";
  const isProduction = process.env.NODE_ENV === "production";

  // The mock client returns canned, plausible-looking evaluations. Silently
  // falling back to it in production means real hiring decisions get fabricated
  // with no error surfaced anywhere — so it now requires an explicit opt-in and
  // is refused outright in production.
  if (mockExplicitlyEnabled && !isProduction) {
    console.warn("⚠️ USE_MOCK_LLM=true — returning MockGroq client. Responses are canned, not real evaluations.");
    return new MockGroq() as unknown as Groq;
  }

  if (!apiKey || apiKey === "gsk_dummy_key_for_build") {
    if (isProduction) {
      throw new Error(
        "GROQ_API_KEY is missing or invalid. Refusing to serve fabricated AI evaluations in production."
      );
    }
    console.warn("⚠️ Missing GROQ_API_KEY in a non-production environment. Using MockGroq client — responses are NOT real.");
    return new MockGroq() as unknown as Groq;
  }

  // Bound every call: the SDK default is a 10 minute timeout, which hangs a live
  // interview rather than failing it.
  const realClient = new Groq({ apiKey, timeout: 30_000, maxRetries: 1 });

  return new Proxy(realClient, {
    get(target, prop, receiver) {
      if (prop === 'chat') {
        const realChat = target.chat;
        return new Proxy(realChat, {
          get(chatTarget, chatProp) {
            if (chatProp === 'completions') {
              const realCompletions = chatTarget.completions;
              return new Proxy(realCompletions, {
                get(compTarget, compProp) {
                  if (compProp === 'create') {
                    return async function(params: any) {
                      // Map abstract model names to correct prefixed API model identifiers
                      const modelMap: Record<string, string> = {
                        "gpt-oss-120b": "openai/gpt-oss-120b",
                        "qwen3.6-27b": "qwen/qwen3.6-27b"
                      };
                      if (params.model && modelMap[params.model]) {
                        params.model = modelMap[params.model];
                      }

                      // Groq reserves max_tokens against the per-minute token
                      // budget before the call runs. A 4096 default on every
                      // uncapped call exhausted the on_demand tier (8K TPM) in
                      // two requests, so agents were rate limited mid-interview.
                      if (params.max_tokens === undefined) {
                        params.max_tokens = 1500;
                      }
                      // gpt-oss spends most of its output on hidden reasoning.
                      // Low effort is enough for rubric scoring and JSON
                      // extraction, and cuts both latency and token use.
                      if (String(params.model).includes("gpt-oss") && params.reasoning_effort === undefined) {
                        params.reasoning_effort = "low";
                      }

                      const model = params.model || "unknown";
                      const messagesCount = params.messages?.length || 0;
                      console.log(`[GROQ API REQUEST] Model: ${model}. Message segments: ${messagesCount}. Temperature: ${params.temperature || 0.7}`);
                      // One automatic retry when Groq rate limits with a short
                      // wait (common on the free tier at the end of a minute).
                      // Longer waits fail fast so callers can fall back.
                      const createWithShortRetry = async () => {
                        try {
                          return await realCompletions.create(params);
                        } catch (err: any) {
                          const m = String(err?.message ?? "").match(/try again in ([\d.]+)(ms|s)/i);
                          const waitMs = m ? Number(m[1]) * (m[2].toLowerCase() === "s" ? 1000 : 1) : Infinity;
                          if (err?.status === 429 && waitMs <= 3000) {
                            await new Promise((r) => setTimeout(r, Math.ceil(waitMs) + 150));
                            return await realCompletions.create(params);
                          }
                          throw err;
                        }
                      };
                      try {
                        const start = Date.now();
                        const result = await createWithShortRetry();
                        const duration = Date.now() - start;
                        console.log(`[GROQ API SUCCESS] Call resolved in ${duration}ms.`);
                        return result;
                      } catch (err: any) {
                        const errorMsg = err.message || String(err);
                        const status = err.status || "Unknown Status";
                        console.error(`[GROQ API FAILURE] Status Code: ${status}. Detail: ${errorMsg}`);
                        throw new Error(`AI LLM Service Unavailable [${status}]: ${errorMsg}`);
                      }
                    };
                  }
                  return Reflect.get(compTarget, compProp);
                }
              });
            }
            return Reflect.get(chatTarget, chatProp);
          }
        });
      }
      return Reflect.get(target, prop, receiver);
    }
  });
}
