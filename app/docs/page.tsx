export default function IntroductionPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-10">
      <header>
        <h1 className="text-4xl font-bold tracking-tight text-[#00ff87]">Introduction</h1>
        <p className="mt-4 text-lg text-gray-400">
          InterviewAI runs structured, AI-led technical interviews end to end — from resume
          ingestion through adaptive questioning, live code execution, and a scored hiring report.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-white">What the platform does</h2>
        <p className="text-gray-400 leading-relaxed">
          A recruiter creates a room and invites a candidate by email. The candidate joins with a
          room code, uploads a resume, and is interviewed by a panel of agents that adapt to the
          answers given. Every response is evaluated across seven dimensions, and the session ends
          with a report a hiring manager can act on.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-white">How questions are generated</h2>
        <p className="text-gray-400 leading-relaxed">
          Questions are not drawn from a fixed bank. The question agent receives the structured
          resume, the job description, the interview phase, a difficulty derived from prior answers,
          and the last three evaluations — then writes a question that cites the candidate&apos;s own
          projects and ties them to the role&apos;s requirements. Personally identifying fields are
          stripped before anything reaches the model.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-white">Stack</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[
            ["Application", "Next.js 16 · React 19 · Tailwind CSS 4"],
            ["Data", "Supabase Postgres · Drizzle ORM · Row Level Security"],
            ["Inference", "Groq · openai/gpt-oss-120b"],
            ["Email", "Resend, with DKIM and SPF on the sending domain"],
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
