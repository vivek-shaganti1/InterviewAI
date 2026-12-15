import Link from "next/link";
import Logo from "./Logo";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "/features" },
      { label: "RecruiterOS", href: "/enterprise/dashboard" },
      { label: "Interactive Demo", href: "/demo" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Documentation", href: "/docs" },
      { label: "Security", href: "/docs/enterprise-security" },
      { label: "FAQ", href: "/docs/faq" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Contact", href: "/contact" },
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="relative z-10 border-t border-brand-fg/10 dark:border-white/10 bg-brand-bg/50 backdrop-blur-md mt-20">
      <div className="mx-auto max-w-7xl px-6 py-12 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-8 md:gap-12 pb-12">
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <Logo variant="lockup" size={36} />
            </div>
            <p className="text-sm text-brand-fg/60 max-w-xs font-medium leading-relaxed">
              AI-led technical interviews with adaptive questions, live coding and integrity signals,
              scored for a hiring team to review.
            </p>
          </div>

          {COLUMNS.map((column) => (
            <div key={column.title}>
              <h4 className="text-xs font-bold uppercase tracking-wider text-brand-fg/40 mb-4">
                {column.title}
              </h4>
              <ul className="space-y-2.5">
                {column.links.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="text-sm font-semibold text-brand-fg/70 hover:text-accent-green transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-brand-fg/5 dark:border-white/5 pt-8 text-xs font-semibold text-brand-fg/40">
          © {new Date().getFullYear()} InterviewAI
        </div>
      </div>
    </footer>
  );
}
