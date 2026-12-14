import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { getPublicProfileByUsername } from "@/lib/network/data";
import { PublicProfile } from "@/app/network/_components/PublicProfile";

// Rendered per request with no data cache, so switching a profile to private
// takes effect immediately (it 404s from then on).
export const dynamic = "force-dynamic";

// Dedupe the lookup between generateMetadata and the page within one request.
const loadProfile = cache((username: string) => getPublicProfileByUsername(username));

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const view = await loadProfile(username);
  if (!view) return { title: "Profile not found", robots: { index: false } };
  return { title: `@${view.username} · Interview Network` };
}

export default async function PublicProfilePage({ params }: Props) {
  const { username } = await params;
  // Private and non-existent profiles are indistinguishable: both 404.
  const view = await loadProfile(username);
  if (!view) notFound();

  return (
    <div className="min-h-screen bg-brand-bg text-brand-fg">
      <nav className="sticky top-0 z-50 glass-panel border-b border-brand-fg/5 dark:border-white/5">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 flex h-16 items-center justify-between">
          <Link
            href="/network/leaderboard"
            className="flex items-center gap-2 text-sm font-bold text-brand-fg/60 hover:text-brand-fg transition-colors"
          >
            <ChevronLeft size={16} /> Leaderboard
          </Link>
          <div className="flex items-center gap-2">
            <Logo size={24} />
            <span className="text-sm font-black tracking-wider uppercase">Interview Network</span>
          </div>
        </div>
      </nav>
      <main className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8">
        <PublicProfile view={view} />
      </main>
    </div>
  );
}
