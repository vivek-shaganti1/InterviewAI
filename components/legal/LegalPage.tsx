import type { ReactNode } from "react";
import Navbar from "@/components/ui/Navbar";
import Footer from "@/components/ui/Footer";

// NEEDS LAWYER REVIEW: the text of app/privacy/page.tsx and app/terms/page.tsx
// was written to match what the code does. It has not been reviewed by a lawyer.
// When the code starts or stops collecting or sharing something, update both pages.

export function LegalPage({
  title,
  intro,
  updated,
  children,
}: {
  title: string;
  intro: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <main className="relative min-h-screen bg-brand-bg text-brand-fg">
      <Navbar />
      <article className="mx-auto max-w-3xl px-6 pt-24 pb-12">
        <h1 className="text-4xl md:text-5xl font-black tracking-tight">{title}</h1>
        <p className="mt-3 text-sm text-brand-fg/60">Last updated: {updated}</p>
        <p className="mt-6 text-lg leading-relaxed text-brand-fg/80">{intro}</p>
        <div className="mt-12 space-y-12">{children}</div>
      </article>
      <Footer />
    </main>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
      <div className="mt-4 space-y-4 leading-relaxed text-brand-fg/75">{children}</div>
    </section>
  );
}

export function LegalList({ items }: { items: [label: string, body: string][] }) {
  return (
    <ul className="space-y-3">
      {items.map(([label, body]) => (
        <li key={label}>
          <strong className="font-semibold text-brand-fg">{label}.</strong> {body}
        </li>
      ))}
    </ul>
  );
}
