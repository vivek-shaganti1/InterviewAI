import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Terms of use · InterviewAI",
  description: "The rules for using InterviewAI, for candidates and hiring teams.",
};

const link = "font-semibold text-accent-green underline";

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of use"
      updated="16 December 2026"
      intro="These are the rules for using InterviewAI. They apply to candidates, hiring teams and visitors."
    >
      <LegalSection title="The service">
        <p>
          InterviewAI lets a hiring company run an AI-led interview, score the answers and review the
          results. It is in early access: features can change, and it may be unavailable at times. We
          do not promise a particular level of uptime.
        </p>
      </LegalSection>

      <LegalSection title="Your account">
        <p>
          Give accurate details, keep your password to yourself and use your own account. An interview
          invitation is for the person it was sent to.
        </p>
      </LegalSection>

      <LegalSection title="If you are a candidate">
        <ul className="list-disc space-y-2 pl-6">
          <li>The interview is for a job at the company that invited you, not at InterviewAI.</li>
          <li>Give your own answers and follow the instructions from the hiring company.</li>
          <li>
            The interview uses your camera and records certain activity, as described on the{" "}
            <Link href="/privacy" className={link}>privacy page</Link>. You are asked to agree before
            it starts.
          </li>
          <li>
            If you need a different format or adjusted checks, contact the hiring company before you
            start.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="If you are a hiring team">
        <ul className="list-disc space-y-2 pl-6">
          <li>You control the interview data and are responsible for how you use it.</li>
          <li>
            You make the hiring decision. Read the answers and do not rely only on an AI score,
            recommendation or integrity flag.
          </li>
          <li>
            Follow the laws that apply to you, including those on employment, discrimination, privacy
            and the use of AI or face data in hiring. Give candidates any notice the law requires.
          </li>
          <li>Answer candidates who ask for access, deletion, human review or adjustments.</li>
          <li>Upload and invite only where you have the right to use the person&apos;s details.</li>
        </ul>
      </LegalSection>

      <LegalSection title="AI results">
        <p>
          Scores, summaries, recommendations and gaze signals are produced by software and can be
          wrong, incomplete or biased. They are there to help a person review an interview. They are
          not a fact about a candidate.
        </p>
      </LegalSection>

      <LegalSection title="What is not allowed">
        <ul className="list-disc space-y-2 pl-6">
          <li>Trying to get into accounts, interviews or data that are not yours.</li>
          <li>Disrupting the service, or using the code runner for anything except the interview.</li>
          <li>Taking an interview as someone else, or having someone take it for you.</li>
          <li>Copying or publishing another person&apos;s interview data without the right to do so.</li>
        </ul>
        <p>Accounts that break these rules may be suspended.</p>
      </LegalSection>

      <LegalSection title="Other companies' services">
        <p>
          The service depends on other providers, listed on the{" "}
          <Link href="/privacy" className={link}>privacy page</Link>. A problem at one of them can
          affect an interview.
        </p>
      </LegalSection>

      <LegalSection title="Changes and questions">
        <p>
          When these terms change, we update the date at the top. Send questions through the{" "}
          <Link href="/contact" className={link}>contact form</Link>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
