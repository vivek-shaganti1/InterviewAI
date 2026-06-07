import { DocsSidebar } from '@/components/docs/DocsSidebar';
import { DocsTOC } from '@/components/docs/DocsTOC';

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="dark min-h-screen bg-brand-bg text-brand-fg">
      <div className="flex max-w-screen-2xl mx-auto pt-16">
        <DocsSidebar />
        <main className="flex-1 min-w-0 px-8 py-10">
          {children}
        </main>
        <DocsTOC />
      </div>
    </div>
  );
}
