import { DocsList, DocsPage } from "@/components/docs/DocsPage";

const FAQS: [string, string][] = [
  ["Which AI model is used?", "openai/gpt-oss-120b, served by Groq. We have not trained or fine-tuned a model of our own."],
  ["Does the AI make the hiring decision?", "No. It scores answers and writes a recommendation. A person on the hiring team records the decision."],
  ["Is the scoring free of bias?", "We do not claim that. AI scores can be wrong and can carry bias, which is why a person should read the answers."],
  ["Is the platform certified for SOC 2 or similar?", "No. InterviewAI does not hold any compliance certification."],
  ["Is the whole interview recorded on video?", "No. Only short silent clips around flagged events are uploaded. Answers are stored as text."],
  ["How long is interview data kept?", "There is no automatic deletion today. To ask for deletion, contact the hiring company that invited you."],
  ["How does speech work?", "The browser's own speech recognition turns speech into text. Some browsers send the audio to their maker to do this. Candidates can type answers instead."],
  ["Does it understand every accent?", "That depends on the browser's speech recognition, which is set to US English. Candidates can correct the text or type when it gets words wrong."],
  ["What happens if a candidate loses connection?", "Answers already scored are saved. The candidate can open the invitation link again and continue, as long as the invitation and the room are still open."],
  ["Which languages are supported for coding?", "Python, JavaScript, Java and C++."],
  ["Can two candidates get the same question?", "Yes. Interview questions are written for each session and usually differ, but coding problems come from a fixed bank."],
  ["How long is an interview?", "The recruiter sets the length. The default is 45 minutes."],
  ["Can a candidate ask for adjustments?", "Yes, by contacting the hiring company before the interview. Every answer can be typed instead of spoken, and the recruiter chooses the interview length. There is no separate accessibility mode."],
  ["Do you connect to an applicant tracking system?", "Not at the moment, and there is no public API."],
];

export default function FAQPage() {
  return (
    <DocsPage title="Frequently Asked Questions" intro="Short answers about how InterviewAI works today.">
      <DocsList items={FAQS} />
    </DocsPage>
  );
}
