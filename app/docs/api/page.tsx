import { DocsPage, DocsSection } from "@/components/docs/DocsPage";

export default function APIReferencePage() {
  return (
    <DocsPage title="API" intro="There is no public API at the moment.">
      <DocsSection title="What exists today">
        <p>
          The application has internal endpoints that its own pages use. They need a signed-in
          session, can change without notice and are not meant for other software. There are no API
          keys to issue and no outgoing webhooks.
        </p>
      </DocsSection>
      <DocsSection title="Getting data out">
        <p>Hiring teams can export an interview report as a PDF from the candidate&apos;s page.</p>
      </DocsSection>
    </DocsPage>
  );
}
