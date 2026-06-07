"use client";
import React from 'react';
import { motion } from 'framer-motion';

export default function FAQPage() {
  const faqs = [
    { q: "How is the AI interviewer trained?", a: "Our models are fine-tuned on millions of data points from elite technical and behavioral interviews. We utilize a mixture-of-experts (MoE) architecture to ensure domain-specific accuracy (e.g., a specialized sub-model just for assessing React knowledge)." },
    { q: "What happens if a candidate loses internet connection?", a: "The session is instantly paused. The platform retains the precise state of the code editor and conversation. Upon reconnection, the candidate resumes exactly where they left off without penalty." },
    { q: "Can candidates use external IDEs?", a: "No. Our built-in code editor provides full IntelliSense and syntax highlighting. Forcing execution within our sandbox ensures absolute telemetry integrity." },
    { q: "How do you detect AI-generated code from candidates?", a: "Our Anti-Cheat engine analyzes keystroke dynamics, paste buffers, and compilation frequency. If a candidate pastes a perfect solution, the AI immediately pivots to ask deep, granular questions about specific lines of that code to verify understanding." },
    { q: "Is the platform SOC2 Type II compliant?", a: "Yes, we undergo annual SOC2 Type II audits. All data is encrypted at rest and in transit." },
    { q: "How does the pricing scale?", a: "We offer usage-based pricing per completed interview, with volume discounts for enterprise tiers conducting 10,000+ interviews annually." },
    { q: "Does the AI suffer from hallucination?", a: "We mitigate hallucination via a strict RAG pipeline hooked into verified documentation, and deterministic guardrails. The AI is constrained to evaluating against a predefined, immutable rubric." },
    { q: "Can the AI understand heavy accents?", a: "Yes. Our ASR (Automatic Speech Recognition) models are specifically trained on diverse global accents to ensure absolute fairness and zero voice-bias." },
    { q: "How long does a typical interview last?", a: "Standard configurations range from 45 to 60 minutes, though RecruiterOS allows custom durations down to 15-minute screening formats." },
    { q: "What integrations do you support?", a: "Native integrations for Greenhouse, Lever, Workday, and Ashby. Custom integrations are supported via our Webhook and REST API." },
    { q: "Can we customize the AI's appearance or voice?", a: "Yes. Enterprise clients can configure the vocal tone, pace, and visual representation to align with their employer brand." },
    { q: "Is the code execution environment secure?", a: "Extremely. Code runs in ephemeral Firecracker microVMs without external internet access, mitigating any risk of malicious code execution on our infrastructure." },
    { q: "How do you ensure zero-bias in scoring?", a: "The AI evaluates strictly based on the transcribed text, code logic, and predefined rubrics. It is blind to candidate demographics, age, or visual appearance." },
    { q: "What happens if the AI encounters an edge-case candidate answer?", a: "If confidence scores drop below a threshold, the system flags the session for human review, pausing automated final judgments." },
    { q: "Can candidates request accommodations?", a: "Yes. The platform supports extended time modifiers and text-based-only interfaces for accessibility compliance (WCAG 2.1 AA)." },
    { q: "Do you retain candidate video feeds?", a: "By default, video is retained for 30 days to allow recruiter review via the Replay Engine, then permanently purged. Data retention policies are fully configurable." },
    { q: "Can I test the AI interviewer before deploying it?", a: "Yes, RecruiterOS includes a 'Sandbox Mode' allowing hiring managers to take the interview exactly as a candidate would." },
    { q: "How do you prevent candidates from leaking questions?", a: "Questions are dynamically generated based on a root concept. No two candidates ever receive the exact same prompt, rendering 'leak sites' ineffective." },
    { q: "What programming languages are supported?", a: "We currently support over 40 languages, including Python, Go, Rust, Java, C++, JavaScript/TypeScript, and domain-specific languages like SQL." },
    { q: "What is the typical ROI for enterprise customers?", a: "Our clients typically see an 80% reduction in engineering hours spent interviewing, and a 40% improvement in candidate-to-offer conversion rates due to objective screening." }
  ];

  return (
    <div className="min-h-screen bg-[#050505] text-white p-8 font-sans selection:bg-[#00ff87] selection:text-black">
      <div className="max-w-6xl mx-auto space-y-12">
        <header>
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-5xl font-extrabold tracking-tight mb-4"
          >
            Frequently Asked <span className="text-[#00ff87]">Questions</span>
          </motion.h1>
          <p className="text-xl text-gray-400">
            Everything you need to know about deploying autonomous AI interviews at scale.
          </p>
        </header>

        <section className="space-y-6">
          {faqs.map((faq, idx) => (
            <motion.div 
              key={idx}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ delay: (idx % 5) * 0.1 }}
              className="bg-white/5 border border-white/10 p-6 rounded-2xl hover:bg-white/10 transition-colors"
            >
              <h3 className="text-[#00ff87] font-bold text-lg mb-3">Q. {faq.q}</h3>
              <p className="text-gray-300 text-sm leading-relaxed">{faq.a}</p>
            </motion.div>
          ))}
        </section>
      </div>
    </div>
  );
}
