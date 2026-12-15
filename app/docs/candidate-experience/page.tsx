export default function CandidateExperiencePage() {
  const steps = [
    ["Join", "The candidate opens the link in the invitation email and signs in, or creates an account, with the invited email address."],
    ["Device check", "Camera and microphone access is checked before the interview starts, and the candidate is asked to consent to proctoring."],
    ["Adaptive interview", "Questions cover experience, technical skills, behaviour and system design, depending on the length. Answers can be spoken or typed. Difficulty follows the candidate's performance."],
    ["Coding round", "If the room includes one, problems are solved in an in-browser editor and run on Judge0 against test cases, in Python, JavaScript, Java or C++."],
    ["Wrap-up", "The interview is submitted to the hiring team, who review it and contact the candidate. Candidates are not shown their scores."],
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
          Each answer is saved when it is scored. If the connection drops, the candidate can open the
          invitation link again and continue from the saved answers, as long as the invitation and
          room are still open. Text that was not submitted may be lost. A recruiter can also pause a
          room, which stops new questions and scoring until it is resumed.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-white">What is recorded</h2>
        <p className="text-gray-400 leading-relaxed">
          Answers, code submissions and activity records are stored with the session for the
          organisation that owns the room. Short silent webcam clips are stored only around flagged
          events. When a resume is added, its full text is sent to the AI provider once to be read;
          later questions use the skills, projects and experience found in it. See the{" "}
          <a href="/privacy" className="text-[#00ff87] underline">privacy page</a> for details.
        </p>
      </section>
    </div>
  );
}
