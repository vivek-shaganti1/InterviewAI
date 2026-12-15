import { DocsList, DocsPage, DocsSection } from "@/components/docs/DocsPage";

export default function RecruiterOSPage() {
  return (
    <DocsPage title="RecruiterOS" intro="The workspace where a hiring team sets up interviews and reviews candidates.">
      <DocsSection title="What you can do">
        <DocsList
          items={[
            ["Rooms", "Create a room for a role, set the job description, question count, duration, coding round and interviewer style. Pause or resume a room."],
            ["Invitations", "Invite candidates by email and see the delivery status."],
            ["Candidate review", "Read answers, scores, code, flagged clips and the AI summary. Compare candidates and add notes."],
            ["Decisions", "Advance, hold, reject or hire. The AI recommendation never moves a candidate to one of these by itself."],
            ["Reports", "Open the interview report and export it as a PDF."],
            ["Team", "Invite colleagues as admin, recruiter, hiring manager or observer. Each role has its own permissions."],
          ]}
        />
      </DocsSection>
      <DocsSection title="Integrations">
        <p>There are no applicant tracking system integrations at the moment.</p>
      </DocsSection>
    </DocsPage>
  );
}
