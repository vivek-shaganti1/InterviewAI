"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  ArrowLeft,
  Copy,
  CheckCircle2,
  Users,
  Shield,
  Pause,
  Play,
  Archive,
  Settings,
  Clock,
  Zap,
  Eye,
  Code,
  Brain,
  Target,
  TrendingUp,
  AlertTriangle,
  Mail,
  UserPlus,
  Loader2,
  ArrowUpRight
} from "lucide-react";
import { STRICTNESS_LABELS } from "@/lib/enterprise/room-config";
import { inviteCandidateAction, retryInviteAction, getInviteLinkAction, markCandidateInvalidAction, updateRoomConfigAction, duplicateRoomAction, archiveRoomAction, deleteRoomAction } from "../../actions/rooms";
import { RoomSettingsModal } from "./RoomSettingsModal";
import toast from "react-hot-toast";


const STATUS_COLORS: Record<string, { label: string; color: string; bg: string; border: string }> = {
  invited: { label: "INVITED", color: "text-zinc-400", bg: "bg-zinc-500/10", border: "border-zinc-500/20" },
  sent: { label: "SENT", color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20" },
  delivered: { label: "DELIVERED", color: "text-indigo-400", bg: "bg-indigo-500/10", border: "border-indigo-500/20" },
  opened: { label: "OPENED", color: "text-purple-400", bg: "bg-purple-500/10", border: "border-purple-500/20" },
  clicked: { label: "CLICKED", color: "text-pink-400", bg: "bg-pink-500/10", border: "border-pink-500/20" },
  verified: { label: "VERIFIED", color: "text-teal-400", bg: "bg-teal-500/10", border: "border-teal-500/20" },
  joined: { label: "JOINED", color: "text-cyan-400", bg: "bg-cyan-500/10", border: "border-cyan-500/20" },
  interview_started: { label: "INTERVIEW STARTED", color: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/20" },
  in_progress: { label: "IN PROGRESS", color: "text-orange-400", bg: "bg-orange-500/10", border: "border-orange-500/20" },
  completed: { label: "COMPLETED", color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20" },
  ai_evaluated: { label: "AI EVALUATED", color: "text-green-400", bg: "bg-green-500/10", border: "border-green-500/20" },
  ranked: { label: "RANKED", color: "text-violet-400", bg: "bg-violet-500/10", border: "border-violet-500/20" },
  shortlisted: { label: "SHORTLISTED", color: "text-fuchsia-400", bg: "bg-fuchsia-500/10", border: "border-fuchsia-500/20" },
  hired: { label: "HIRED", color: "text-accent-green", bg: "bg-accent-green/10", border: "border-accent-green/20" },
  offered: { label: "OFFER", color: "text-accent-green", bg: "bg-accent-green/10", border: "border-accent-green/20" },
  on_hold: { label: "ON HOLD", color: "text-yellow-400", bg: "bg-yellow-500/10", border: "border-yellow-500/20" },
  rejected: { label: "REJECTED", color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20" },
  withdrawn: { label: "WITHDRAWN", color: "text-brand-fg/50", bg: "bg-brand-fg/5", border: "border-brand-fg/10" },
  expired: { label: "EXPIRED", color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20" },
  bounced: { label: "DELIVERY FAILED", color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20" },
  failed: { label: "DELIVERY FAILED", color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20" },
};

function getCandidateLifecycle(c: any): string {
  // Recruiter decisions (see lib/hiring/pipeline.ts STORED_VALUE).
  if (c.pipelineStatus === 'hired') return 'hired';
  if (c.pipelineStatus === 'offered') return 'offered';
  if (c.pipelineStatus === 'on_hold') return 'on_hold';
  if (c.pipelineStatus === 'rejected') return 'rejected';
  if (c.pipelineStatus === 'archived' && c.status === 'completed') return 'withdrawn';
  if (c.pipelineStatus === 'shortlisted') return 'shortlisted';
  if (c.pipelineStatus === 'ranked' || c.pipelineStatus === 'team_review') return 'ranked';
  if (c.status === 'completed' && c.overallScore !== null && c.overallScore !== undefined && c.overallScore > 0) return 'ai_evaluated';
  if (c.status === 'completed') return 'completed';
  if (c.status === 'in_progress') return 'in_progress';
  if (c.status === 'interview_started' || c.pipelineStatus === 'interview_in_progress') return 'interview_started';
  if (c.status === 'joined') return 'joined';
  if (c.status === 'verified') return 'verified';
  if (c.status === 'clicked') return 'clicked';
  if (c.status === 'opened') return 'opened';
  if (c.status === 'delivered') return 'delivered';
  if (c.status === 'sent') return 'sent';
  if (c.status === 'bounced' || c.status === 'failed') return 'failed';
  if (c.status === 'expired') return 'expired';
  return c.status || 'invited';
}

type SkillBreakdown = {
  technical: number | null;
  communication: number | null;
  coding: number | null;
  authenticity: number | null;
};

export function RoomDetailClient({ room: initialRoom, candidates, skillBreakdowns = {} }: { room: any; candidates: any[]; skillBreakdowns?: Record<string, SkillBreakdown> }) {
  const [room, setRoom] = useState(initialRoom);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [candsList, setCandsList] = useState<any[]>(candidates);
  const [copied, setCopied] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isArchiving, setIsArchiving] = useState(false);
  const [isInviting, setIsInviting] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteMessage, setInviteMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  // Sync state with props
  React.useEffect(() => {
    setRoom(initialRoom);
  }, [initialRoom]);


  // Sync state with props
  React.useEffect(() => {
    setCandsList(candidates);
  }, [candidates]);

  // Real-Time SSE Status Engine
  React.useEffect(() => {
    if (!room?.id) return;

    // Bounded reconnect: the default EventSource behaviour retries forever, so
    // a failing endpoint became a reconnect storm against an already-struggling
    // server. There was also no onerror handler at all here.
    const MAX_RETRIES = 5;
    let retries = 0;
    let source: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const connect = () => {
      if (cancelled) return;
      const eventSource = new EventSource(`/api/realtime?roomId=${room.id}`);
      source = eventSource;

      eventSource.onmessage = (event) => {
        retries = 0;
        try {
          const data = JSON.parse(event.data);
          if (Array.isArray(data)) {
            setCandsList(data);
          }
        } catch (err) {
          console.error("[Realtime SSE Update Error]:", err);
        }
      };

      eventSource.onerror = () => {
        eventSource.close();
        if (cancelled || retries >= MAX_RETRIES) return;
        const delay = Math.min(30000, 1000 * 2 ** retries);
        retries++;
        retryTimer = setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      source?.close();
    };
  }, [room?.id]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteLoading(true);
    setInviteMessage(null);
    const res = await inviteCandidateAction(room.id, inviteEmail, inviteName);
    if (res.success) {
      setInviteMessage({ type: 'success', text: `Invitation sent to ${inviteEmail}!` });
      setInviteEmail("");
      setInviteName("");
      // The room's live EventSource refreshes the list. Fetching
      // /api/realtime here awaited a stream that never ends, so the button
      // spun forever and each invite left a server stream polling the DB.
    } else {
      setInviteMessage({ type: 'error', text: res.error || "Failed to send invitation." });
    }
    setInviteLoading(false);
  };

  const handleRetryInvite = React.useCallback(async (c: any) => {
    if (!room?.id) return;
    const res = await retryInviteAction(room.id, c.candidateEmail, c.candidateName || "");
    if (res.success) {
      alert(`Retry email dispatched successfully to ${c.candidateEmail}`);
    } else {
      alert(`Retry failed: ${res.error}`);
    }
  }, [room?.id]);

  const handleCopyInviteLink = React.useCallback(async (c: any) => {
    if (!room?.id) return;
    const res = await getInviteLinkAction(room.id, c.candidateEmail);
    if (res.success && res.inviteUrl) {
      navigator.clipboard.writeText(res.inviteUrl);
      alert(`Invitation link copied to clipboard:\n${res.inviteUrl}`);
    } else {
      alert(`Could not copy link: ${res.error || "no active link found"}`);
    }
  }, [room?.id]);

  const handleMarkInvalid = React.useCallback(async (c: any) => {
    if (confirm(`Are you sure you want to mark ${c.candidateEmail} as invalid? This clears room capacity space.`)) {
      const res = await markCandidateInvalidAction(c.id);
      if (res.success) {
        // Refresh local list
        setCandsList(prev => prev.map(p => p.id === c.id ? { ...p, status: 'expired' } : p));
      }
    }
  }, []);

  if (!room) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="text-center">
          <h1 className="text-3xl font-black mb-2">404</h1>
          <p className="text-brand-fg/40 text-sm">Room not found</p>
          <Link href="/enterprise/rooms" className="text-accent-green text-xs font-bold hover:underline mt-2 inline-block">
            ← Back to Rooms
          </Link>
        </div>
      </div>
    );
  }

  const config = room.roomConfig;
  const completed = candsList.filter(c => c.status === 'completed');
  const inProgress = candsList.filter(c => c.status === 'in_progress');
  
  // Only active candidates count toward room capacity limit
  const activeCandidates = candsList.filter(c => 
    c.status !== 'expired' && 
    c.status !== 'bounced' && 
    c.status !== 'failed' && 
    c.pipelineStatus !== 'rejected' && 
    c.pipelineStatus !== 'archived'
  );
  const activeCount = activeCandidates.length;
  const isRoomFull = activeCount >= room.maxCandidates;
  const liveCompletionRate = candsList.length > 0 ? Math.round((completed.length / candsList.length) * 100) : 0;

  const avgScore = completed.length > 0
    ? Math.round(completed.reduce((s, c) => s + (c.overallScore || 0), 0) / completed.length)
    : 0;
  const topScore = completed.length > 0 ? Math.max(...completed.map(c => c.overallScore || 0)) : 0;

  const copyCode = () => {
    navigator.clipboard.writeText(room.roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleCompare = React.useCallback((id: string) => {
    setCompareIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : prev.length < 2 ? [...prev, id] : [prev[1], id]);
  }, []);

  const compareA = compareIds.length >= 1 ? completed.find(c => c.id === compareIds[0]) : null;
  const compareB = compareIds.length >= 2 ? completed.find(c => c.id === compareIds[1]) : null;

  const EMPTY_SKILLS: SkillBreakdown = { technical: null, communication: null, coding: null, authenticity: null };
  const skillsA: SkillBreakdown = (compareA?.sessionId && skillBreakdowns[compareA.sessionId]) || EMPTY_SKILLS;
  const skillsB: SkillBreakdown = (compareB?.sessionId && skillBreakdowns[compareB.sessionId]) || EMPTY_SKILLS;

  return (
    <div className="max-w-6xl space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <Link href="/enterprise/rooms" className="flex items-center gap-1 text-xs font-bold text-brand-fg/30 hover:text-brand-fg transition mb-3">
          <ArrowLeft size={12} /> Back to Rooms
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black tracking-tight">{room.name}</h1>
            <p className="text-sm text-brand-fg/35 mt-0.5">{config?.roleTitle || 'General Role'}</p>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={copyCode} className="flex items-center gap-1.5 font-mono text-sm font-bold text-accent-green bg-accent-green/10 border border-accent-green/20 px-4 py-2 rounded-xl hover:bg-accent-green/15 transition">
              {copied ? <><CheckCircle2 size={14} /> Copied!</> : <><Copy size={14} /> {room.roomCode}</>}
            </button>
            <button 
              onClick={() => setIsSettingsOpen(true)}
              className="p-2 rounded-xl border border-brand-fg/5 dark:border-white/5 text-brand-fg/30 hover:text-brand-fg transition"
            >
              <Settings size={16} />
            </button>
          </div>
        </div>
      </motion.div>


      {/* Stats Row */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="grid gap-3 grid-cols-2 sm:grid-cols-5">
        <MiniStat label="Capacity" value={`${activeCount}/${room.maxCandidates}`} icon={<Users size={12} />} />
        <MiniStat label="Completion %" value={`${liveCompletionRate}%`} icon={<CheckCircle2 size={12} />} />
        <MiniStat label="Live Now" value={String(inProgress.length)} icon={<Zap size={12} className="text-green-500" />} live />
        <MiniStat label="Avg Score" value={avgScore > 0 ? String(avgScore) : "—"} icon={<TrendingUp size={12} />} />
        <MiniStat label="Top Score" value={topScore > 0 ? String(topScore) : "—"} icon={<Target size={12} />} />
      </motion.div>

      {/* Config Strip */}
      {config && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }} className="flex flex-wrap gap-2">
          <ConfigPill icon={<Brain size={9} />} label={`Tech ${config.technicalFocus}%`} />
          <ConfigPill icon={<span className="text-[8px]">#</span>} label={`${config.questionCount} Qs`} />
          <ConfigPill icon={<Clock size={9} />} label={`${config.interviewDuration}min`} />
          {config.enableCodingRound && <ConfigPill icon={<Code size={9} />} label={`${config.numberOfCodingQuestions} coding`} />}
          <ConfigPill icon={<Shield size={9} />} label={STRICTNESS_LABELS[config.telemetryStrictness as keyof typeof STRICTNESS_LABELS]?.label || config.telemetryStrictness} />
          <ConfigPill icon={<Eye size={9} />} label={`Auth ${config.authenticSensitivity}%`} />
        </motion.div>
      )}

      {/* Main Content */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Candidate List */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black uppercase tracking-widest text-brand-fg/40">Candidates</h2>
            {compareIds.length > 0 && (
              <span className="text-[10px] font-bold text-accent-green">
                {compareIds.length}/2 selected for comparison
              </span>
            )}
          </div>

          {candsList.sort((a, b) => (b.overallScore || 0) - (a.overallScore || 0)).map((c, i) => (
            <CandidateRow
              key={c.id}
              c={c}
              isSelected={compareIds.includes(c.id)}
              onToggleCompare={toggleCompare}
              onRetryInvite={handleRetryInvite}
              onCopyInviteLink={handleCopyInviteLink}
              onMarkInvalid={handleMarkInvalid}
              onChangeEmail={(candidate) => {
                setInviteEmail(candidate.candidateEmail);
                setInviteName(candidate.candidateName || "");
                setIsInviting(true);
              }}
              index={i}
            />
          ))}
        </motion.div>

        {/* Comparison Panel */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="space-y-4">
          <h2 className="text-sm font-black uppercase tracking-widest text-brand-fg/40">Candidate Comparison</h2>

          {compareA && compareB ? (
            <div className="glass-panel rounded-3xl border border-brand-fg/5 dark:border-white/5 p-5 space-y-4">
              {/* Headers */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="text-xs font-bold truncate text-accent-green">{compareA.candidateName?.split(' ')[0]}</div>
                <div className="text-[9px] font-black uppercase tracking-widest text-brand-fg/20">vs</div>
                <div className="text-xs font-bold truncate text-purple-400">{compareB.candidateName?.split(' ')[0]}</div>
              </div>

              {/* Score Bars — real evaluation data only; "—" where none exists */}
              {[
                { label: "Overall", a: compareA.overallScore ?? null, b: compareB.overallScore ?? null },
                { label: "Technical", a: skillsA.technical, b: skillsB.technical },
                { label: "Communication", a: skillsA.communication, b: skillsB.communication },
                { label: "Coding", a: skillsA.coding, b: skillsB.coding },
                { label: "Authenticity", a: skillsA.authenticity, b: skillsB.authenticity },
              ].map(item => (
                <div key={item.label} className="space-y-1">
                  <div className="text-[9px] font-bold text-brand-fg/25 text-center">{item.label}</div>
                  <div className="flex items-center gap-1.5">
                    {/* A bar (right-to-left) */}
                    <div className="flex-1 h-2 rounded-full bg-brand-fg/5 dark:bg-white/5 overflow-hidden flex justify-end">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${item.a ?? 0}%` }}
                        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full rounded-full bg-gradient-to-l from-accent-green to-accent-emerald"
                      />
                    </div>
                    <div className="w-14 text-center">
                      <span className="text-[10px] font-black text-accent-green">{item.a ?? "—"}</span>
                      <span className="text-[8px] text-brand-fg/15 mx-0.5">|</span>
                      <span className="text-[10px] font-black text-purple-400">{item.b ?? "—"}</span>
                    </div>
                    {/* B bar (left-to-right) */}
                    <div className="flex-1 h-2 rounded-full bg-brand-fg/5 dark:bg-white/5 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${item.b ?? 0}%` }}
                        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full rounded-full bg-gradient-to-r from-purple-400 to-violet-500"
                      />
                    </div>
                  </div>
                </div>
              ))}

              {/* Recommendation */}
              <div className="mt-3 p-3 rounded-xl bg-accent-green/5 border border-accent-green/10">
                <div className="text-[9px] font-black uppercase tracking-widest text-accent-green mb-1">AI Recommendation</div>
                <div className="text-xs font-medium text-brand-fg/60">
                  {compareA.overallScore === null || compareA.overallScore === undefined ||
                   compareB.overallScore === null || compareB.overallScore === undefined
                    ? "Not enough scored data to compare these candidates yet."
                    : (compareA.overallScore || 0) >= (compareB.overallScore || 0)
                    ? `${compareA.candidateName?.split(' ')[0]} shows stronger overall performance with ${(compareA.overallScore || 0) - (compareB.overallScore || 0)} point advantage.`
                    : `${compareB.candidateName?.split(' ')[0]} demonstrates higher scores with ${(compareB.overallScore || 0) - (compareA.overallScore || 0)} point lead.`
                  }
                </div>
              </div>
            </div>
          ) : (
            <div className="glass-panel rounded-3xl border border-brand-fg/5 dark:border-white/5 p-8 text-center">
              <Users size={32} className="mx-auto text-brand-fg/10 mb-3" />
              <div className="text-xs font-bold text-brand-fg/25">Select 2 completed candidates</div>
              <div className="text-[10px] text-brand-fg/15 mt-1">Click &quot;Compare&quot; on any completed candidate to start</div>
            </div>
          )}

          {/* Invite Candidates */}
          {/* Invite Candidates */}
          <div className="glass-panel rounded-2xl border border-brand-fg/5 dark:border-white/5 p-4 space-y-4">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-brand-fg/25">Invite Candidates</h3>
            {isRoomFull ? (
              <div className="p-3.5 bg-red-500/10 border border-red-500/20 rounded-xl text-xs space-y-3">
                <div className="font-bold text-red-400 flex items-center gap-1.5 uppercase tracking-wider text-[10px]">
                  <AlertTriangle size={14} /> Room Full
                </div>
                <p className="text-[10px] text-brand-fg/60 leading-relaxed">
                  Active candidate limit ({room.maxCandidates}) reached. Increase capacity under settings to invite more candidates.
                </p>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setIsSettingsOpen(true)}
                    className="flex-1 bg-accent-green hover:bg-accent-green/90 text-black font-bold py-2 px-2.5 rounded-lg text-[10px] text-center transition"
                  >
                    Increase Capacity
                  </button>
                  <button 
                    onClick={() => setIsInviting(false)}
                    className="flex-1 bg-brand-fg/5 hover:bg-brand-fg/10 text-brand-fg/75 font-bold py-2 px-2.5 rounded-lg text-[10px] text-center border border-brand-fg/10 transition"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : !isInviting ? (
              <button 
                onClick={() => setIsInviting(true)}
                className="w-full flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold transition duration-300 bg-accent-green text-black hover:bg-accent-green/90 shadow-[0_0_15px_rgba(34,197,94,0.3)]"
              >
                <UserPlus size={14} /> Send Invitation
              </button>
            ) : (
              <form onSubmit={handleInvite} className="space-y-3">
                <input 
                  type="text"
                  placeholder="Candidate Name"
                  required
                  value={inviteName}
                  onChange={e => setInviteName(e.target.value)}
                  className="w-full bg-brand-bg/50 border border-brand-fg/10 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-accent-green"
                />
                <input 
                  type="email"
                  placeholder="candidate@example.com"
                  required
                  value={inviteEmail}
                  onChange={e => setInviteEmail(e.target.value)}
                  className="w-full bg-brand-bg/50 border border-brand-fg/10 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-accent-green"
                />
                {inviteMessage && (
                  <div className={`text-[10px] font-bold p-2 rounded-lg ${inviteMessage.type === 'success' ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                     {inviteMessage.text}
                  </div>
                )}
                <div className="flex gap-2">
                  <button 
                    type="button"
                    onClick={() => setIsInviting(false)}
                    className="flex-1 px-3 py-2 text-xs font-bold rounded-xl border border-brand-fg/10 text-brand-fg/50 hover:bg-brand-fg/5 transition"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    disabled={inviteLoading}
                    className="flex-[2] flex justify-center items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl transition bg-accent-green text-black hover:bg-accent-green/90"
                  >
                    {inviteLoading ? <Loader2 size={12} className="animate-spin" /> : <Mail size={12} />}
                    Send Invite
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Live Activity Feed */}
          <div className="glass-panel rounded-2xl border border-brand-fg/5 dark:border-white/5 p-4 space-y-3">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-brand-fg/25">Live Room Activity</h3>
            <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
              {candsList.slice(0, 4).map(c => {
                const lc = getCandidateLifecycle(c);
                const timeStr = new Date(c.completedAt || c.joinedAt || c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                return (
                  <div key={c.id} className="text-[10px] flex items-center justify-between border-b border-brand-fg/5 pb-1.5 last:border-0">
                    <span className="font-medium text-brand-fg/75 truncate max-w-[130px]">{c.candidateName || c.candidateEmail}</span>
                    <span className="font-bold text-accent-green uppercase tracking-wider text-[8px] bg-accent-green/10 px-1 py-0.5 rounded border border-accent-green/15">{lc}</span>
                    <span className="text-[8px] text-brand-fg/25">{timeStr}</span>
                  </div>
                );
              })}
              {candsList.length === 0 && (
                <div className="text-[10px] text-brand-fg/30 italic">No activity logs recorded.</div>
              )}
            </div>
          </div>

          {/* Room Actions */}
          <div className="glass-panel rounded-2xl border border-brand-fg/5 dark:border-white/5 p-4 space-y-2">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-brand-fg/25 mb-2">Room Actions</h3>
            {room.status === 'active' && (
              <button 
                onClick={async () => {
                  try {
                    const { pauseRoomAction } = await import('../actions');
                    const res = await pauseRoomAction(room.id);
                    if (res.success) {
                      setRoom({...room, status: 'paused'});
                    }
                  } catch(e) {}
                }}
                className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-yellow-500 hover:bg-yellow-500/5 transition">
                <Pause size={12} /> Pause Room
              </button>
            )}
            {room.status === 'paused' && (
              <button 
                onClick={async () => {
                  try {
                    const { resumeRoomAction } = await import('../actions');
                    const res = await resumeRoomAction(room.id);
                    if (res.success) {
                      setRoom({...room, status: 'active'});
                    }
                  } catch(e) {}
                }}
                className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-green-500 hover:bg-green-500/5 transition">
                <Play size={12} /> Resume Room
              </button>
            )}
            <button
              disabled={room.status === 'archived' || isArchiving}
              onClick={async () => {
                setIsArchiving(true);
                try {
                  const res = await archiveRoomAction(room.id);
                  if (res.success) {
                    setRoom({ ...room, status: 'archived' });
                    toast.success("Room archived");
                  } else {
                    toast.error(res.error || "Failed to archive room");
                  }
                } catch (e: any) {
                  toast.error(e?.message || "Failed to archive room");
                } finally {
                  setIsArchiving(false);
                }
              }}
              className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-brand-fg/30 hover:bg-brand-fg/5 transition disabled:opacity-40 disabled:cursor-not-allowed">
              <Archive size={12} /> {room.status === 'archived' ? 'Room Archived' : 'Archive Room'}
            </button>
          </div>
        </motion.div>
      </div>

      <RoomSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        room={room}
        onUpdate={(updatedRoom) => setRoom(updatedRoom)}
        onDuplicate={async () => {
          if (confirm("Are you sure you want to duplicate this room?")) {
            const res = await duplicateRoomAction(room.id);
            if (res.success && res.room) {
              toast.success("Room duplicated successfully! Redirecting...");
              window.location.href = `/enterprise/rooms/${res.room.id}`;
            } else {
              toast.error(res.error || "Failed to duplicate room");
            }
          }
        }}
        onArchive={async () => {
          if (confirm("Are you sure you want to archive this room?")) {
            const res = await archiveRoomAction(room.id);
            if (res.success && res.room) {
              toast.success("Room archived successfully!");
              setRoom(res.room);
            } else {
              toast.error(res.error || "Failed to archive room");
            }
          }
        }}
        onDelete={async () => {
          if (confirm("WARNING: Are you sure you want to delete this room? This action is permanent and cannot be undone.")) {
            const res = await deleteRoomAction(room.id);
            if (res.success) {
              toast.success("Room deleted successfully!");
              window.location.href = "/enterprise/rooms";
            } else {
              toast.error(res.error || "Failed to delete room");
            }
          }
        }}
      />
    </div>
  );
}


// ─── Sub-Components ─────────────────────────────────────────────

function MiniStat({ label, value, icon, live }: { label: string; value: string; icon: React.ReactNode; live?: boolean }) {
  return (
    <div className={`glass-panel rounded-xl p-3 border border-brand-fg/5 dark:border-white/5 ${live ? "border-green-500/20" : ""}`}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-[9px] font-black uppercase tracking-widest text-brand-fg/25">{label}</span>
        {icon}
      </div>
      <div className={`text-lg font-black ${live ? "text-green-500" : ""}`}>{value}</div>
    </div>
  );
}

function ConfigPill({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <span className="flex items-center gap-1 text-[9px] font-bold text-brand-fg/30 bg-brand-fg/[0.03] dark:bg-white/[0.03] px-2 py-1 rounded-lg">
      {icon} {label}
    </span>
  );
}

interface CandidateRowProps {
  c: any;
  isSelected: boolean;
  onToggleCompare: (id: string) => void;
  onRetryInvite: (c: any) => void;
  onCopyInviteLink: (c: any) => void;
  onMarkInvalid: (c: any) => void;
  onChangeEmail: (c: any) => void;
  index: number;
}

const CandidateRow = React.memo(function CandidateRow({
  c,
  isSelected,
  onToggleCompare,
  onRetryInvite,
  onCopyInviteLink,
  onMarkInvalid,
  onChangeEmail,
  index
}: CandidateRowProps) {
  const lifecycle = getCandidateLifecycle(c);
  const statusCfg = STATUS_COLORS[lifecycle] || STATUS_COLORS.invited;
  const isCompleted = c.status === 'completed';
  const hasBounce = lifecycle === 'failed' || lifecycle === 'bounced';
  const bounceReason = c.emailLogMetadata?.bounceReason || "Domain Rejected";

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.25 + index * 0.03 }}
      className={`glass-panel rounded-2xl p-4 border transition-all duration-300 ${
        isSelected ? "border-accent-green/40 bg-accent-green/5" : "border-brand-fg/5 dark:border-white/5"
      }`}
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Score / Status */}
            <div className={`h-10 w-10 rounded-xl flex items-center justify-center text-xs font-black ${
              isCompleted
                ? (c.overallScore || 0) >= 85 ? "bg-green-500/10 text-green-500"
                  : (c.overallScore || 0) >= 70 ? "bg-yellow-500/10 text-yellow-500"
                  : "bg-red-500/10 text-red-500"
                : c.status === 'in_progress' ? "bg-green-500/10 text-green-500 animate-pulse"
                : "bg-brand-fg/5 dark:bg-white/5 text-brand-fg/20"
            }`}>
              {isCompleted ? c.overallScore : c.status === 'in_progress' ? '⚡' : '—'}
            </div>

            {/* Name & Command Center link */}
            <div>
              {c.candidateId ? (
                <Link href={`/enterprise/candidates/${c.candidateId}`} className="text-sm font-bold hover:text-accent-green transition-colors flex items-center gap-1">
                  {c.candidateName || c.candidateEmail}
                  <ArrowUpRight size={10} className="opacity-40" />
                </Link>
              ) : (
                <span className="text-sm font-bold text-brand-fg/60">
                  {c.candidateName || c.candidateEmail}
                </span>
              )}
              <div className="text-[10px] text-brand-fg/30 mt-0.5">{c.candidateEmail}</div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex flex-col items-end gap-1">
              <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border ${statusCfg.bg} ${statusCfg.color} ${statusCfg.border}`}>
                {statusCfg.label}
              </span>
              {(() => {
                const ts = c.status === 'completed' ? c.completedAt 
                  : c.status === 'in_progress' ? (c.joinedAt || c.createdAt)
                  : c.status === 'joined' ? c.joinedAt
                  : c.status === 'opened' ? (c.openedAt || c.createdAt)
                  : c.status === 'delivered' ? (c.deliveredAt || c.createdAt)
                  : c.status === 'bounced' ? (c.bouncedAt || c.createdAt)
                  : c.createdAt;
                return ts ? (
                  <span className="text-[8px] text-brand-fg/30 font-semibold uppercase tracking-wider">
                    {new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                ) : null;
              })()}
            </div>

            {isCompleted && (
              <button
                onClick={() => onToggleCompare(c.id)}
                className={`text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-lg transition-all ${
                  isSelected ? "bg-accent-green text-brand-bg" : "bg-brand-fg/5 dark:bg-white/5 text-brand-fg/25 hover:text-brand-fg"
                }`}
              >
                {isSelected ? "✓ Compare" : "Compare"}
              </button>
            )}
          </div>
        </div>

        {/* Progress bar representing recruitment funnel state */}
        <div className="w-full bg-brand-fg/5 dark:bg-white/5 h-1 rounded-full overflow-hidden mt-1">
          <div 
            className="h-full bg-gradient-to-r from-accent-green to-accent-emerald transition-all duration-500"
            style={{
              width: lifecycle === 'hired' || lifecycle === 'rejected' || lifecycle === 'withdrawn' ? '100%' :
                     lifecycle === 'offered' ? '95%' :
                     lifecycle === 'shortlisted' || lifecycle === 'on_hold' ? '90%' :
                     lifecycle === 'ranked' ? '80%' :
                     lifecycle === 'ai_evaluated' ? '70%' :
                     lifecycle === 'completed' ? '60%' :
                     lifecycle === 'in_progress' ? '50%' :
                     lifecycle === 'interview_started' ? '40%' :
                     lifecycle === 'joined' ? '30%' :
                     lifecycle === 'verified' ? '25%' :
                     lifecycle === 'clicked' ? '20%' :
                     lifecycle === 'opened' ? '15%' :
                     lifecycle === 'delivered' ? '10%' :
                     lifecycle === 'sent' ? '5%' : '2%'
            }}
          />
        </div>

        {/* Bounce / Delivery Failure Alert */}
        {hasBounce && (
          <div className="mt-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs space-y-2 text-red-400">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertTriangle size={12} className="shrink-0" />
              <span>DELIVERY FAILED: {bounceReason}</span>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button 
                onClick={() => onRetryInvite(c)}
                className="px-2.5 py-1 rounded bg-red-500/20 hover:bg-red-500/30 text-white font-bold transition text-[9px] uppercase tracking-wider"
              >
                Retry
              </button>
              <button 
                onClick={() => onCopyInviteLink(c)}
                className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-white font-bold transition text-[9px] uppercase tracking-wider"
              >
                Copy Link
              </button>
              <button 
                onClick={() => onMarkInvalid(c)}
                className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-white font-bold transition text-[9px] uppercase tracking-wider"
              >
                Mark Invalid
              </button>
              <button 
                onClick={() => onChangeEmail(c)}
                className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-white font-bold transition text-[9px] uppercase tracking-wider"
              >
                Change Email
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}, (prevProps, nextProps) => {
  return prevProps.isSelected === nextProps.isSelected &&
         prevProps.index === nextProps.index &&
         prevProps.c.status === nextProps.c.status &&
         prevProps.c.overallScore === nextProps.c.overallScore &&
         prevProps.c.pipelineStatus === nextProps.c.pipelineStatus &&
         prevProps.c.candidateName === nextProps.c.candidateName &&
         prevProps.c.candidateEmail === nextProps.c.candidateEmail &&
         prevProps.c.candidateId === nextProps.c.candidateId;
});
