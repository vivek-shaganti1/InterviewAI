export default function CandidateExperiencePage() {
  const steps = [
    ["Join", "The candidate opens the invite link or enters a room code at /join. No account is required to sit an interview."],
    ["Resume upload", "A text-based PDF up to 10 MB. Text is extracted, then parsed into structured skills, projects, and experience. If parsing fails the candidate is told — the interview never proceeds on an unparsed resume."],
    ["Device check", "Camera and microphone permissions are requested up front so the session is not interrupted later."],
    ["Adaptive interview", "Phases move through resume, technical, system design, and behavioural. Difficulty follows the candidate's performance — strong answers escalate, weak answers get probed."],
    ["Coding round", "Problems are solved in an in-browser Monaco editor and executed server-side against test cases. Language, runtime, and output are captured with the submission."],
    ["Wrap-up", "Answers are scored across technical depth, communication, architecture, confidence, authenticity, leadership, and reasoning."],
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-10">
      <header>
        <h1 className="text-4xl font-bold tracking-tight text-[#00ff87]">Candidate Experience</h1>
        <p className="mt-4 text-lg text-gray-400">
          What a candidate actually goes through, in order.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-white">The session, step by step</h2>
        <ol className="space-y-3">
          {steps.map(([title, body], i) => (
            <li key={title} className="flex gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-5">
              <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border border-[#00ff87]/30 bg-[#00ff87]/10 text-xs font-semibold text-[#00ff87]">
                {i + 1}
              </span>
              <div>
                <h3 className="font-semibold text-white">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-gray-400">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-white">Interruptions and connection loss</h2>
        <p className="text-gray-400 leading-relaxed">
          Session state is persisted continuously. If the connection drops, the candidate resumes at
          the same question with the same elapsed context rather than restarting. A recruiter can
          also pause a room, which blocks further input until it is resumed.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-white">What is recorded</h2>
        <p className="text-gray-400 leading-relaxed">
          Transcripts, code submissions, and behavioural telemetry are stored against the session and
          scoped to the organisation that owns the room. Resume text sent for analysis has contact
          details, raw text, and identifiers removed first — the model receives skills, projects, and
          experience only.
        </p>
      </section>
    </div>
  );
}
