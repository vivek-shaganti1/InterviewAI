import { DocsList, DocsPage, DocsSection } from "@/components/docs/DocsPage";

export default function ReplayEnginePage() {
  return (
    <DocsPage title="Replay" intro="A timeline of the interview for the hiring team. It is not a full video recording.">
      <DocsSection title="What a reviewer can see">
        <DocsList
          items={[
            ["Timeline", "Logged events, such as tab switches and fullscreen exits, at the time they happened."],
            ["Questions and answers", "The text of each question and answer."],
            ["Code", "Submitted code. Individual keystrokes are not recorded."],
            ["Focus figures", "Focus readings taken during the interview."],
            ["Flagged clips", "Short silent webcam clips around flagged events, shown on the candidate's page."],
            ["Notes", "Team members can add notes to the session."],
          ]}
        />
      </DocsSection>
    </DocsPage>
  );
}
