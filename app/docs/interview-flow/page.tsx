import { DocsList, DocsPage, DocsSection } from "@/components/docs/DocsPage";

export default function InterviewFlowPage() {
  return (
    <DocsPage title="Interview Flow" intro="The order of an interview, and what decides how long each part is.">
      <DocsSection title="Phases">
        <DocsList
          items={[
            ["Introduction", "One opening question."],
            ["Resume and experience", "Questions about past work."],
            ["Technical", "Questions tied to the skills in the job description."],
            ["Coding", "Included when the recruiter turns the coding round on. Problems come from a built-in bank with test cases."],
            ["Behavioral", "Questions about how the candidate has worked."],
            ["System design", "Design questions, when the interview is long enough to include them."],
            ["Closing", "One last question before the interview is submitted."],
          ]}
        />
        <p>Short interviews skip some phases. The recruiter sets the total number of questions.</p>
      </DocsSection>
      <DocsSection title="Time">
        <p>
          The recruiter sets one duration for the whole interview. When time runs out, the interview
          is submitted with the answers given so far.
        </p>
      </DocsSection>
      <DocsSection title="Identity">
        <p>
          Candidates sign in with the email address that was invited. The platform does not check
          government ID and does not match faces against a photo.
        </p>
      </DocsSection>
    </DocsPage>
  );
}
