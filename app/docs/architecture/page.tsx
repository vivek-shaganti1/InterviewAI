import { DocsList, DocsPage, DocsSection } from "@/components/docs/DocsPage";

export default function ArchitecturePage() {
  return (
    <DocsPage title="Architecture" intro="One Next.js application and a small set of hosted services.">
      <DocsSection title="Services">
        <DocsList
          items={[
            ["Application", "Next.js 16 and React 19 on Vercel. Server functions are configured to run in Vercel's Seoul region."],
            ["Database, sign-in and file storage", "Supabase: Postgres (through Drizzle ORM), Supabase Auth and Supabase Storage."],
            ["AI", "Groq, running the openai/gpt-oss-120b model. It writes questions, reads resumes and scores answers."],
            ["Code execution", "Judge0. Candidate code is sent to Judge0 and the output comes back to the server."],
            ["Email", "Resend, for invitations, completion notices and report notices."],
            ["Rate limiting", "Upstash Redis when it is configured, otherwise a limiter inside each server instance."],
          ]}
        />
      </DocsSection>
      <DocsSection title="What runs in the candidate's browser">
        <p>
          Face and gaze tracking uses MediaPipe inside the browser. Speech is turned into text by the
          browser&apos;s own speech recognition, and questions are read aloud with the browser&apos;s
          own voice. There is no live video stream to our servers.
        </p>
      </DocsSection>
    </DocsPage>
  );
}
