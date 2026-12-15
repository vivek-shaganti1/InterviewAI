import { DocsList, DocsPage, DocsSection } from "@/components/docs/DocsPage";

export default function AIAgentsPage() {
  return (
    <DocsPage
      title="AI Agents"
      intro="Each agent is a separate step with one job. Most are prompts to the same language model; some are fixed rules."
    >
      <DocsSection title="Running the interview">
        <DocsList
          items={[
            ["Planner", "Builds an interview plan from the job description, the role and the resume when there is one."],
            ["Question generator", "Writes the next question from the plan, recent answers and what has already been asked."],
            ["Difficulty", "Raises or lowers difficulty based on earlier scores, within the limits the recruiter set."],
            ["Memory", "Keeps a short summary of strong areas, weak areas and contradictions so later questions can follow up."],
          ]}
        />
      </DocsSection>
      <DocsSection title="Scoring an answer">
        <DocsList
          items={[
            ["Technical", "Accuracy, architecture and reasoning."],
            ["Behavioral", "Clarity of communication, leadership and ownership."],
            ["Authenticity", "Looks for contradictions, invented technologies and overstated experience."],
            ["Recruiter", "Judges fit with the role."],
            ["Telemetry", "A fixed rule, not a model. It turns the on-screen focus figure and proctoring flags into a risk level."],
          ]}
        />
        <p>
          A separate grounding step writes a rubric for the question and scores the answer against it.
          If an agent fails, the answer is marked as not scored and is left out of the averages.
        </p>
      </DocsSection>
      <DocsSection title="Limits">
        <p>
          The agents use a language model and can be wrong or inconsistent. Reviewers should read the
          answers and not rely on the score alone.
        </p>
      </DocsSection>
    </DocsPage>
  );
}
