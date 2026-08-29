"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";

const links = [
  { name: "Introduction", href: "/docs" },
  { name: "Platform Overview", href: "/docs/platform-overview" },
  { name: "Architecture", href: "/docs/architecture" },
  { name: "AI Agents", href: "/docs/ai-agents" },
  { name: "Interview Flow", href: "/docs/interview-flow" },
  { name: "Telemetry Engine", href: "/docs/telemetry-engine" },
  { name: "Replay Engine", href: "/docs/replay-engine" },
  { name: "Scoring System", href: "/docs/scoring-system" },
  { name: "RecruiterOS", href: "/docs/recruiter-os" },
  { name: "Candidate Experience", href: "/docs/candidate-experience" },
  { name: "Enterprise Security", href: "/docs/enterprise-security" },
  { name: "API", href: "/docs/api" },
  { name: "Database Architecture", href: "/docs/database-architecture" },
  { name: "Deployment", href: "/docs/deployment" },
  { name: "FAQ", href: "/docs/faq" },
];

export function DocsSidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 flex-shrink-0 border-r border-white/10 hidden md:block">
      <div className="sticky top-0 p-4">
        {/* There was no way back out of the docs from any docs page. */}
        <Link
          href="/"
          className="group mb-6 flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm font-medium text-gray-400 transition-all hover:border-[#00ff87]/40 hover:bg-[#00ff87]/[0.07] hover:text-[#00ff87]"
        >
          <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-1" />
          Back to InterviewAI
        </Link>

        <nav className="space-y-1">
          {links.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive ? "page" : undefined}
                className={[
                  "block rounded-md px-3 py-2 text-sm transition-colors",
                  isActive
                    ? "bg-[#00ff87]/10 font-medium text-[#00ff87]"
                    : "text-gray-400 hover:bg-white/5 hover:text-white",
                ].join(" ")}
              >
                {link.name}
              </Link>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
