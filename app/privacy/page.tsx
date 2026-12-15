import type { Metadata } from "next";
import Link from "next/link";
import { LegalList, LegalPage, LegalSection } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Privacy · InterviewAI",
  description: "What InterviewAI collects during an interview, why, and who receives it.",
};

const link = "font-semibold text-accent-green underline";

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      updated="16 December 2026"
      intro="InterviewAI is a tool that companies use to interview job candidates. This page explains what it collects, why, and who receives it."
    >
      <LegalSection title="Who is responsible">
        <p>
          The company that invited you decides to run the interview and controls the interview data:
          your answers, scores, clips and the hiring decision. InterviewAI provides the software and
          handles that data for the company. Contact that company first with questions about your
          interview.
        </p>
      </LegalSection>

      <LegalSection title="What is collected">
        <LegalList
          items={[
            ["Account details", "Your name, email address and role. If you sign in with Google, we receive your basic profile from Google. Recruiters can also add a job title, phone number, photo and company details."],
            ["Resume", "If a resume is added to your interview, we store its text and the skills, experience and education found in it."],
            ["Answers", "The questions you are asked, your answers as text, and the scores and comments the AI gives them."],
            ["Code", "The code you run or submit, its output and test results."],
            ["Activity during the interview", "Leaving the tab, window or fullscreen, and attempts to copy, cut, paste or right-click. For a paste we store its length. For a copy we store up to 100 characters of the text you selected."],
            ["Eye and face signals", "Software in your browser looks at the camera image to estimate whether you are looking at the screen, whether a face is visible and whether more than one face is visible. We store the resulting figures and flags. We do not use your face to identify you."],
            ["Consent record", "The consent text you agreed to before starting, when you agreed, and the IP address and browser type used."],
            ["Short video clips", "When the software flags an event, such as looking away for several seconds, a second face, leaving the tab or a blocked paste, your browser uploads a short clip from around that moment. Clips have no sound and there are at most 20 per interview. The rest of the camera feed is not uploaded."],
            ["Technical records", "Some actions by hiring teams are logged with the IP address and browser type. Our hosting providers also process IP addresses to deliver the site."],
            ["Waitlist and contact form", "If you join the waitlist, we store your email address. If you use the contact form, your message is emailed to us."],
          ]}
        />
      </LegalSection>

      <LegalSection title="Speech">
        <p>
          If you answer by voice, your browser&apos;s own speech recognition turns your speech into
          text. Depending on the browser, your audio may be sent to the company that makes it, such as
          Google for Chrome, under that company&apos;s privacy terms. We receive and store the text,
          not the audio. You can type every answer instead of speaking.
        </p>
      </LegalSection>

      <LegalSection title="Why it is used">
        <LegalList
          items={[
            ["To run the interview", "Choosing questions, running code and saving your progress."],
            ["To assess answers", "Producing scores, a summary and a recommendation for the hiring team."],
            ["To check interview integrity", "Giving the hiring team signals to review. Looking away or losing focus can have an ordinary cause, and a flag is not proof of cheating."],
            ["To run the service", "Sign-in, email, security, fixing errors and understanding how the site is used."],
          ]}
        />
      </LegalSection>

      <LegalSection title="AI scoring and the hiring decision">
        <p>
          AI scores your answers and code and writes a recommendation. Integrity and focus signals
          count for a small part of the overall score. AI can be wrong. A person at the hiring company
          makes the hiring decision, and you can ask that company to have a person review your
          interview.
        </p>
      </LegalSection>

      <LegalSection title="Who receives it">
        <p>The hiring company&apos;s team can see your interview. These providers process data for the service:</p>
        <LegalList
          items={[
            ["Vercel", "Hosts the website and runs the server code, in its Seoul region."],
            ["Supabase", "Sign-in, the database and file storage, including the clips."],
            ["Groq", "Runs the AI model. It receives the job description, questions, answers, code and resume text. The resume text is sent as written, including any contact details in it."],
            ["Judge0", "Runs the code you write in a coding round."],
            ["Resend", "Sends email such as invitations and completion notices."],
            ["Upstash", "Limits how often requests can be made, using an account ID or IP address, when it is turned on."],
            ["PostHog", "Usage analytics, such as pages visited and buttons clicked, when it is turned on. It stores an identifier in your browser."],
            ["Sentry", "Error reports, when it is turned on."],
          ]}
        />
        <p>
          The face and gaze software is MediaPipe, made by Google. It runs in your browser and does
          not send your camera image to Google. If our own copy of its files cannot load, your browser
          downloads them from jsDelivr and Google, and they will see that request.
        </p>
        <p>These providers may process data in countries other than yours.</p>
      </LegalSection>

      <LegalSection title="Public profiles">
        <p>
          Interview Network profiles are private unless you make yours public. A public profile shows
          your username and participation, such as interviews completed and streaks. It does not show
          interview scores or hiring decisions.
        </p>
      </LegalSection>

      <LegalSection title="How long it is kept">
        <p>
          We have not set a fixed retention period, and interview data is not deleted automatically.
          It stays until it is removed. You can ask for deletion as described below.
        </p>
      </LegalSection>

      <LegalSection title="Cookies and browser storage">
        <p>
          We use cookies to keep you signed in, and browser storage for settings such as light or dark
          mode. PostHog, when it is turned on, also uses cookies or browser storage.
        </p>
      </LegalSection>

      <LegalSection title="Your choices and requests">
        <p>Contact the hiring company that invited you if you want to:</p>
        <ul className="list-disc space-y-2 pl-6">
          <li>see a copy of your interview data, or correct it;</li>
          <li>have your data deleted;</li>
          <li>have a person review your interview or its AI score;</li>
          <li>
            ask for adjusted checks or a different format, for example because of a disability. Ask
            before you start if you can.
          </li>
        </ul>
        <p>
          If you cannot reach the company, or your question is about your InterviewAI account, use our{" "}
          <Link href="/contact" className={link}>contact form</Link>. Requests are handled by a person;
          there is no self-service download or deletion in the app. Depending on where you live, you
          may have legal rights over your data and may be able to complain to a data protection
          authority.
        </p>
        <p>
          You can choose not to take part in a monitored interview. The interview asks for camera and
          microphone access before it starts, so speak to the hiring company about alternatives.
        </p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>
          When this page changes, we update the date at the top. See also the{" "}
          <Link href="/terms" className={link}>terms of use</Link>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
