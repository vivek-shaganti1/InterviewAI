import { DocsList, DocsPage, DocsSection } from "@/components/docs/DocsPage";

const WEIGHTS: [string, string][] = [
  ["Technical answers", "40%"],
  ["Coding", "30%"],
  ["Communication", "10%"],
  ["Integrity", "10%"],
  ["On-screen focus", "5%"],
  ["Authenticity", "5%"],
];

export default function ScoringSystemPage() {
  return (
    <DocsPage title="Scoring System" intro="How an interview becomes a score and a recommendation.">
      <DocsSection title="Overall score">
        <p>
          The overall score is a weighted average out of 100. If a part is missing, for example when
          there is no coding round, its weight is shared among the others.
        </p>
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-sm">
            <tbody className="divide-y divide-white/5">
              {WEIGHTS.map(([part, weight]) => (
                <tr key={part}>
                  <th scope="row" className="px-4 py-3 font-medium text-gray-300">{part}</th>
                  <td className="px-4 py-3 text-right font-mono text-[#00ff87]">{weight}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DocsSection>
      <DocsSection title="Code">
        <p>
          Code runs against visible and hidden test cases, and an AI review is added. Supported
          languages are Python, JavaScript, Java and C++.
        </p>
      </DocsSection>
      <DocsSection title="AI recommendation">
        <p>
          The model writes a summary with strengths, weaknesses and a label from Strong Hire to Strong
          No Hire. If the label clearly disagrees with the score, or too few answers could be scored,
          the result is marked Needs Review.
        </p>
      </DocsSection>
      <DocsSection title="The person decides">
        <p>
          The recommendation is kept separately from the hiring team&apos;s decision. A team member
          with permission records the decision, and it goes into an audit trail.
        </p>
      </DocsSection>
      <DocsSection title="Limits">
        <p>
          AI scores can be wrong and can carry bias. We have not published an independent accuracy or
          bias study. The same answer may not receive exactly the same score twice.
        </p>
      </DocsSection>
    </DocsPage>
  );
}
