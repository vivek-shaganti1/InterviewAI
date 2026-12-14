import Link from "next/link";
import { ChevronLeft, ChevronRight, Flame, Trophy } from "lucide-react";
import { getLeaderboardPage, getViewer, type LeaderboardSort } from "@/lib/network/data";
import { Reveal } from "../_components/Reveal";
import { panel } from "../_components/StatBlocks";

// Rendered on every request, with no data cache. The page already depends on
// request-time data (the viewer's session cookie to highlight their row, and
// ?page / ?sort), and when someone switches their profile to private they must
// drop off the board immediately rather than linger in a 60 s cache.
export const dynamic = "force-dynamic";

export const metadata = { title: "Leaderboard · Interview Network" };

function hrefFor(page: number, sort: LeaderboardSort) {
  const params = new URLSearchParams();
  if (sort !== "xp") params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  const q = params.toString();
  return `/network/leaderboard${q ? `?${q}` : ""}`;
}

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const sort: LeaderboardSort = sp.sort === "streak" ? "streak" : "xp";
  const requestedPage = Number.parseInt(typeof sp.page === "string" ? sp.page : "1", 10);

  const viewer = await getViewer();
  const board = await getLeaderboardPage({
    page: Number.isFinite(requestedPage) ? requestedPage : 1,
    sort,
    viewerId: viewer?.id ?? null,
  });

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-16">
      <Reveal className="text-center space-y-3">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-amber-500/10 border border-amber-500/30 shadow-[0_0_30px_rgba(245,158,11,0.2)]">
          <Trophy size={26} className="text-amber-500" />
        </div>
        <h1 className="text-4xl font-black tracking-tight">Leaderboard</h1>
        <p className="text-sm text-brand-fg/50 max-w-lg mx-auto">
          Members who made their profile public, ranked by XP earned from completing interviews and keeping streaks.
          Interview scores are never used.
        </p>
      </Reveal>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" role="tablist" aria-label="Sort leaderboard">
          {(["xp", "streak"] as const).map(s => (
            <Link
              key={s}
              href={hrefFor(1, s)}
              role="tab"
              aria-selected={sort === s}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
                sort === s
                  ? "bg-accent-green/10 text-accent-green border border-accent-green/20"
                  : "border border-brand-fg/10 text-brand-fg/60 hover:bg-brand-fg/5"
              }`}
            >
              {s === "xp" ? "Top XP" : "Hottest streaks"}
            </Link>
          ))}
        </div>
        <div className="text-xs text-brand-fg/50">
          {board.viewerRank ? (
            <>
              You&apos;re ranked <span className="font-black text-accent-green">#{board.viewerRank}</span> of {board.total}
            </>
          ) : viewer ? (
            <Link href="/network/dashboard" className="font-bold text-accent-green hover:underline">
              Make your profile public to join the board
            </Link>
          ) : (
            <span>{board.total} public {board.total === 1 ? "member" : "members"}</span>
          )}
        </div>
      </div>

      <Reveal delay={0.1}>
        <div className={`${panel} overflow-hidden`}>
          {board.total === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-bold">Nobody is on the board yet</p>
              <p className="mt-1 text-xs text-brand-fg/50">
                Profiles are private by default. Members appear here once they make theirs public.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-brand-fg/5 dark:border-white/5 text-brand-fg/50 text-xs uppercase tracking-wider">
                    <th scope="col" className="p-4 pl-6 w-16 text-center">Rank</th>
                    <th scope="col" className="p-4">Member</th>
                    <th scope="col" className="p-4">Level</th>
                    <th scope="col" className="p-4">XP</th>
                    <th scope="col" className="p-4">Interviews</th>
                    <th scope="col" className="p-4 pr-6 text-right">Streak (best)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-fg/5 dark:divide-white/5">
                  {board.rows.map(row => (
                    <tr
                      key={row.username}
                      aria-current={row.isViewer ? "true" : undefined}
                      className={row.isViewer ? "bg-accent-green/10" : "hover:bg-brand-fg/5 transition"}
                    >
                      <td className="p-4 pl-6 text-center font-mono text-brand-fg/60">
                        {row.rank <= 3 ? ["🥇", "🥈", "🥉"][row.rank - 1] : row.rank}
                      </td>
                      <td className="p-4">
                        <Link href={`/u/${row.username}`} className="font-bold hover:text-accent-green">
                          @{row.username}
                        </Link>
                        {row.isViewer && (
                          <span className="ml-2 text-[10px] font-black uppercase tracking-widest text-accent-green">You</span>
                        )}
                      </td>
                      <td className="p-4 font-mono">{row.level}</td>
                      <td className="p-4 font-mono font-semibold text-accent-green">{row.xp.toLocaleString()}</td>
                      <td className="p-4 font-mono text-brand-fg/70">{row.interviewsCompleted}</td>
                      <td className="p-4 pr-6 text-right">
                        <span className="inline-flex items-center gap-1.5 text-amber-500 font-mono font-bold">
                          {row.currentStreak} <Flame size={14} className="fill-amber-500/20" />
                          <span className="text-brand-fg/40 font-normal">({row.longestStreak})</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Reveal>

      {board.pageCount > 1 && (
        <nav className="flex items-center justify-center gap-4 text-sm" aria-label="Leaderboard pages">
          {board.page > 1 ? (
            <Link href={hrefFor(board.page - 1, sort)} className="inline-flex items-center gap-1 font-bold text-accent-green hover:underline">
              <ChevronLeft size={14} /> Previous
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1 text-brand-fg/30"><ChevronLeft size={14} /> Previous</span>
          )}
          <span className="text-brand-fg/50">
            Page {board.page} of {board.pageCount}
          </span>
          {board.page < board.pageCount ? (
            <Link href={hrefFor(board.page + 1, sort)} className="inline-flex items-center gap-1 font-bold text-accent-green hover:underline">
              Next <ChevronRight size={14} />
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1 text-brand-fg/30">Next <ChevronRight size={14} /></span>
          )}
        </nav>
      )}
    </div>
  );
}
