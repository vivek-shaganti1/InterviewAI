export default function IntroductionPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-10">
      <header>
        <h1 className="text-4xl font-bold tracking-tight text-[#00ff87]">Introduction</h1>
        <p className="mt-4 text-lg text-gray-400">
          InterviewAI runs structured, AI-led technical interviews: adaptive questions, live code
          execution, and a scored report for the hiring team to review.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-white">What the platform does</h2>
        <p className="text-gray-400 leading-relaxed">
          A recruiter creates a room and invites a candidate by email. The candidate signs in
          with the invited email address and is interviewed by AI agents that adapt to the answers
          given. Each response is scored, and the session ends with a report and a recommendation.
          A person on the hiring team makes the decision.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-white">How questions are generated</h2>
        <p className="text-gray-400 leading-relaxed">
          The question agent receives the job description, the interview phase, a difficulty derived
          from earlier answers, recent evaluations, and the skills and experience read from the
          resume when there is one. It then writes a question tied to the role. Coding problems are
          different: they come from a fixed bank with test cases.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-white">Stack</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[
            ["Application", "Next.js 16 · React 19 · Tailwind CSS 4"],
            ["Data", "Supabase Postgres · Drizzle ORM"],
            ["Inference", "Groq · openai/gpt-oss-120b"],
            ["Code execution", "Judge0"],
            ["Sign-in", "Supabase Auth"],
            ["Email", "Resend"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
              <div className="text-xs font-semibold uppercase tracking-widest text-gray-500">{label}</div>
              <div className="mt-2 text-sm text-gray-300">{value}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-white">Where to go next</h2>
        <ul className="space-y-2 text-gray-400">
          <li>· <span className="text-gray-300">Platform Overview</span> — the product surface, end to end.</li>
          <li>· <span className="text-gray-300">Architecture</span> — how the services fit together.</li>
          <li>· <span className="text-gray-300">AI Agents</span> — the agent panel and what each one decides.</li>
          <li>· <span className="text-gray-300">Scoring System</span> — how a score becomes a recommendation.</li>
          <li>· <span className="text-gray-300">Deployment</span> — environment variables and going live.</li>
        </ul>
      </section>
    </div>
  );
}
