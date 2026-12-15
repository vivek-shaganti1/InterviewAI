import { DocsList, DocsPage, DocsSection } from "@/components/docs/DocsPage";

export default function DatabaseArchitecturePage() {
  return (
    <DocsPage title="Database Architecture" intro="Postgres on Supabase, used through Drizzle ORM.">
      <DocsSection title="Main tables">
        <DocsList
          items={[
            ["organizations, organization_members", "Hiring companies and the people in them."],
            ["interview_rooms, room_candidates, candidate_invitations", "Roles being hired for, who was invited and where each candidate is in the process."],
            ["candidates, candidate_resumes", "Candidate contact details and resume text with the fields read from it."],
            ["interview_sessions, evaluation_reports", "Each interview, with every question, answer and score."],
            ["coding_attempts, coding_reviews", "Submitted code, test results and the AI review."],
            ["behavioral_telemetry, assessment_integrity_events, replay_events", "Focus figures and integrity events."],
            ["hiring_decisions, audit_trail", "The AI recommendation, and the log of decisions made by people."],
          ]}
        />
      </DocsSection>
      <DocsSection title="Files">
        <p>Flagged webcam clips are kept in Supabase Storage. The database holds only a reference to each clip.</p>
      </DocsSection>
      <DocsSection title="Interview memory">
        <p>
          The running summary of an interview is stored as JSON in Postgres. There is no vector
          database.
        </p>
      </DocsSection>
    </DocsPage>
  );
}
