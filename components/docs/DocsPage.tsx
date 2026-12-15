import type { ReactNode } from "react";

export function DocsPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="max-w-4xl mx-auto space-y-10">
      <header>
        <h1 className="text-4xl font-bold tracking-tight text-[#00ff87]">{title}</h1>
        <p className="mt-4 text-lg text-gray-400">{intro}</p>
      </header>
      {children}
    </div>
  );
}

export function DocsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-semibold text-white">{title}</h2>
      <div className="space-y-4 text-gray-400 leading-relaxed">{children}</div>
    </section>
  );
}

/** Label and description rows, used wherever a page lists parts of the product. */
export function DocsList({ items }: { items: [label: string, body: string][] }) {
  return (
    <dl className="space-y-3">
      {items.map(([label, body]) => (
        <div key={label} className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
          <dt className="font-semibold text-white">{label}</dt>
          <dd className="mt-1 text-sm leading-relaxed text-gray-400">{body}</dd>
        </div>
      ))}
    </dl>
  );
}
