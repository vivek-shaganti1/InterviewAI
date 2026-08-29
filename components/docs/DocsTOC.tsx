"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

type Heading = { id: string; text: string; level: number };

function slugify(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .slice(0, 60);
}

/**
 * Builds the table of contents from the headings actually rendered on the page.
 *
 * This component previously rendered the literal string "Table of contents will
 * appear here." on every docs page — a placeholder that shipped to production.
 */
export function DocsTOC() {
  const pathname = usePathname();
  const [headings, setHeadings] = useState<Heading[]>([]);
  const [activeId, setActiveId] = useState<string>("");

  useEffect(() => {
    const main = document.querySelector("main");
    if (!main) return;

    const found: Heading[] = [];
    const seen = new Set<string>();

    main.querySelectorAll("h2, h3").forEach((el) => {
      const text = el.textContent?.trim();
      if (!text) return;

      // Headings in the docs pages carry no ids, so derive stable ones here and
      // de-duplicate so repeated titles still get unique anchors.
      let id = el.id || slugify(text);
      if (!id) return;
      let n = 2;
      while (seen.has(id)) id = `${slugify(text)}-${n++}`;
      seen.add(id);
      el.id = id;

      found.push({ id, text, level: el.tagName === "H3" ? 3 : 2 });
    });

    setHeadings(found);
    setActiveId(found[0]?.id ?? "");

    if (found.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -70% 0px", threshold: 0 }
    );

    found.forEach((h) => {
      const el = document.getElementById(h.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [pathname]);

  // Nothing to link to — render no rail rather than an empty promise.
  if (headings.length === 0) return null;

  return (
    <aside className="w-64 flex-shrink-0 hidden xl:block">
      <div className="p-4 sticky top-20">
        <h4 className="text-xs font-semibold uppercase tracking-widest text-gray-500 mb-4">
          On this page
        </h4>
        <nav className="border-l border-white/10">
          {headings.map((h) => {
            const isActive = h.id === activeId;
            return (
              <a
                key={h.id}
                href={`#${h.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(h.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                  history.replaceState(null, "", `#${h.id}`);
                }}
                className={[
                  "block py-1.5 text-sm transition-colors border-l -ml-px",
                  h.level === 3 ? "pl-6" : "pl-4",
                  isActive
                    ? "border-[#00ff87] text-[#00ff87]"
                    : "border-transparent text-gray-400 hover:text-white",
                ].join(" ")}
              >
                {h.text}
              </a>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
