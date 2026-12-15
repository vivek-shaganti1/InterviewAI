import { DocsList, DocsPage, DocsSection } from "@/components/docs/DocsPage";

export default function TelemetryEnginePage() {
  return (
    <DocsPage title="Telemetry" intro="What is measured during an interview, where it is processed and what is stored.">
      <DocsSection title="Signals">
        <DocsList
          items={[
            ["Gaze and presence", "MediaPipe runs in the browser and estimates whether the candidate is looking at the screen, whether a face is visible and whether there is more than one face."],
            ["Tab and window focus", "Leaving the tab or window, and for how long."],
            ["Fullscreen", "Leaving fullscreen. Repeated exits flag the session for review."],
            ["Copy, cut, paste and right-click", "Blocked in the answer and code areas, and logged. For a paste, only the length is stored. For a copy, up to 100 characters of the selected text are stored."],
          ]}
        />
      </DocsSection>
      <DocsSection title="What leaves the browser">
        <p>
          The full camera feed is not uploaded. The browser sends regular focus figures and event
          records. When an event is flagged, it also uploads a short, low-resolution clip without
          sound from around that moment, up to 20 per interview. Clips are kept in a private storage
          bucket and shown to the hiring team through links that expire after ten minutes.
        </p>
      </DocsSection>
      <DocsSection title="What is not measured">
        <p>
          There is no background-noise analysis, second-voice detection, typing-rhythm analysis or
          emotion recognition.
        </p>
      </DocsSection>
      <DocsSection title="Effect on the score">
        <p>
          Integrity and focus figures are part of the overall score. See Scoring System for the
          weights. Gaze tracking is an estimate and is affected by lighting, glasses, camera position
          and some disabilities, so flags should always be checked by a person.
        </p>
      </DocsSection>
    </DocsPage>
  );
}
