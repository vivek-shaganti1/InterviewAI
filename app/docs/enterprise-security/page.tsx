import { DocsList, DocsPage, DocsSection } from "@/components/docs/DocsPage";

export default function EnterpriseSecurityPage() {
  return (
    <DocsPage title="Security" intro="How access works today, and what we do not claim.">
      <DocsSection title="Access">
        <DocsList
          items={[
            ["Sign-in", "Supabase Auth, with email and password or a Google account."],
            ["Roles", "Admin, recruiter, hiring manager and observer, each with a fixed set of permissions."],
            ["Organizations", "Interview records belong to one organization. The server checks who is asking before it returns an interview."],
            ["Audit trail", "Hiring decisions and key workspace actions are logged with the person and the time."],
          ]}
        />
      </DocsSection>
      <DocsSection title="Interview data">
        <DocsList
          items={[
            ["Flagged clips", "Stored in a private bucket and opened through links that expire after ten minutes."],
            ["Candidate code", "Runs on Judge0, not on our application servers, with time and memory limits."],
          ]}
        />
      </DocsSection>
      <DocsSection title="Certifications">
        <p>
          InterviewAI does not hold any security or compliance certification. Single sign-on through
          SAML is not available.
        </p>
      </DocsSection>
      <DocsSection title="Privacy">
        <p>
          The <a href="/privacy" className="text-[#00ff87] underline">privacy page</a> lists what is
          collected and which companies process it.
        </p>
      </DocsSection>
    </DocsPage>
  );
}
