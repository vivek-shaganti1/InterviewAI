import { DocsList, DocsPage, DocsSection } from "@/components/docs/DocsPage";

export default function PlatformOverview() {
  return (
    <DocsPage
      title="Platform Overview"
      intro="InterviewAI runs AI-led technical interviews and gives the hiring team a scored record to review."
    >
      <DocsSection title="How it works">
        <DocsList
          items={[
            ["1. A recruiter creates a room", "The room holds the role, the job description, the question count, the duration and the coding settings."],
            ["2. The candidate is invited by email", "The link works only for the invited email address and can expire."],
            ["3. The AI runs the interview", "Questions are written as the interview goes, based on the job description, earlier answers and the resume when there is one."],
            ["4. Answers and code are scored", "Evaluator agents score each answer. Code runs against test cases on Judge0."],
            ["5. A person decides", "The report contains an AI recommendation. Advancing, rejecting or hiring a candidate is a separate action taken by a member of the hiring team."],
          ]}
        />
      </DocsSection>
      <DocsSection title="Integrity signals">
        <p>
          During the interview the browser tracks where the candidate is looking, tab switches,
          fullscreen exits and copy or paste attempts. These are signals for a reviewer. They can
          have innocent causes and do not prove cheating.
        </p>
      </DocsSection>
    </DocsPage>
  );
}
