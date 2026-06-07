import Link from 'next/link';

export function DocsSidebar() {
  const links = [
    { name: 'Introduction', href: '/docs' },
    { name: 'Platform Overview', href: '/docs/platform-overview' },
    { name: 'Architecture', href: '/docs/architecture' },
    { name: 'AI Agents', href: '/docs/ai-agents' },
    { name: 'Interview Flow', href: '/docs/interview-flow' },
    { name: 'Telemetry Engine', href: '/docs/telemetry-engine' },
    { name: 'Replay Engine', href: '/docs/replay-engine' },
    { name: 'Scoring System', href: '/docs/scoring-system' },
    { name: 'RecruiterOS', href: '/docs/recruiter-os' },
    { name: 'Candidate Experience', href: '/docs/candidate-experience' },
    { name: 'Enterprise Security', href: '/docs/enterprise-security' },
    { name: 'API', href: '/docs/api' },
    { name: 'Database Architecture', href: '/docs/database-architecture' },
    { name: 'Deployment', href: '/docs/deployment' },
    { name: 'FAQ', href: '/docs/faq' },
  ];

  return (
    <aside className="w-64 flex-shrink-0 border-r border-white/10 hidden md:block">
      <nav className="p-4 space-y-1">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="block px-3 py-2 text-sm text-gray-400 hover:text-white hover:bg-white/5 rounded-md transition-colors"
          >
            {link.name}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
