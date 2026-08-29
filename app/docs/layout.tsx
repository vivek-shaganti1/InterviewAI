import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { DocsSidebar } from '@/components/docs/DocsSidebar';
import { DocsTOC } from '@/components/docs/DocsTOC';

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="dark min-h-screen bg-brand-bg text-brand-fg">
      {/* The sidebar (and with it the only way back) is hidden below md, so the
          mobile breakpoint needs its own exit. */}
      <div className="sticky top-0 z-30 border-b border-white/10 bg-brand-bg/80 backdrop-blur md:hidden">
        <Link
          href="/"
          className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-gray-300 transition-colors hover:text-[#00ff87]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to InterviewAI
        </Link>
      </div>

      <div className="flex max-w-screen-2xl mx-auto pt-16">
        <DocsSidebar />
        <main className="flex-1 min-w-0 px-6 py-10 md:px-8">
          {children}
        </main>
        <DocsTOC />
      </div>
    </div>
  );
}
