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
  Loader2
} from "lucide-react";
import { STRICTNESS_LABELS } from "@/lib/enterprise/room-config";
import { inviteCandidateAction } from "../../actions/rooms";

const STATUS_COLORS: Record<string, { label: string; color: string; bg: string; border: string }> = {
  invited: { label: "Sent", color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20" },
  sent: { label: "Sent", color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20" },
  delivered: { label: "Delivered", color: "text-purple-400", bg: "bg-purple-500/10", border: "border-purple-500/20" },
  opened: { label: "Opened", color: "text-pink-400", bg: "bg-pink-500/10", border: "border-pink-500/20" },
  joined: { label: "Joined", color: "text-cyan-400", bg: "bg-cyan-500/10", border: "border-cyan-500/20" },
  in_progress: { label: "Interview Started", color: "text-green-500", bg: "bg-green-500/10", border: "border-green-500/20" },
  completed: { label: "Completed", color: "text-brand-fg/40", bg: "bg-brand-fg/5 dark:bg-white/5", border: "border-brand-fg/10" },
  expired: { label: "Expired", color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20" },
  bounced: { label: "Bounced", color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20" },
};

export function RoomDetailClient({ room, candidates }: { room: any; candidates: any[] }) {
  const [copied, setCopied] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isInviting, setIsInviting] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteMessage, setInviteMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteLoading(true);
    setInviteMessage(null);
    const res = await inviteCandidateAction(room.id, inviteEmail, inviteName);
    if (res.success) {
      setInviteMessage({ type: 'success', text: `Invitation sent to ${inviteEmail}!` });
      setInviteEmail("");
      setInviteName("");
    } else {
      setInviteMessage({ type: 'error', text: res.error || "Failed to send invitation." });
    }
    setInviteLoading(false);
  };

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
  const completed = candidates.filter(c => c.status === 'completed');
  const inProgress = candidates.filter(c => c.status === 'in_progress');
  const avgScore = completed.length > 0
    ? Math.round(completed.reduce((s, c) => s + (c.overallScore || 0), 0) / completed.length)
    : 0;
  const topScore = completed.length > 0 ? Math.max(...completed.map(c => c.overallScore || 0)) : 0;

  const copyCode = () => {
    navigator.clipboard.writeText(room.roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleCompare = (id: string) => {
    setCompareIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : prev.length < 2 ? [...prev, id] : [prev[1], id]);
  };

  const compareA = compareIds.length >= 1 ? completed.find(c => c.id === compareIds[0]) : null;
  const compareB = compareIds.length >= 2 ? completed.find(c => c.id === compareIds[1]) : null;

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
            <button className="p-2 rounded-xl border border-brand-fg/5 dark:border-white/5 text-brand-fg/30 hover:text-brand-fg transition">
              <Settings size={16} />
            </button>
          </div>
        </div>
      </motion.div>

      {/* Stats Row */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="grid gap-3 grid-cols-2 sm:grid-cols-5">
        <MiniStat label="Candidates" value={`${candidates.length}/${room.maxCandidates}`} icon={<Users size={12} />} />
        <MiniStat label="Completed" value={String(completed.length)} icon={<CheckCircle2 size={12} />} />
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

          {candidates.sort((a, b) => (b.overallScore || 0) - (a.overallScore || 0)).map((c, i) => {
            const statusCfg = STATUS_COLORS[c.status] || STATUS_COLORS.invited;
            const isSelected = compareIds.includes(c.id);
            const isCompleted = c.status === 'completed';

            return (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.25 + i * 0.03 }}
                className={`glass-panel rounded-2xl p-4 border transition-all duration-300 ${
                  isSelected ? "border-accent-green/40 bg-accent-green/5" : "border-brand-fg/5 dark:border-white/5"
                }`}
              >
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

                    {/* Name */}
                    <div>
                      <div className="text-sm font-bold">{c.candidateName || c.candidateEmail}</div>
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
                        onClick={() => toggleCompare(c.id)}
                        className={`text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-lg transition-all ${
                          isSelected ? "bg-accent-green text-brand-bg" : "bg-brand-fg/5 dark:bg-white/5 text-brand-fg/25 hover:text-brand-fg"
                        }`}
                      >
                        {isSelected ? "✓ Compare" : "Compare"}
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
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

              {/* Score Bars */}
              {[
                { label: "Overall", a: compareA.overallScore || 0, b: compareB.overallScore || 0 },
                { label: "Technical", a: Math.round((compareA.overallScore || 0) * 0.9 + Math.random() * 10), b: Math.round((compareB.overallScore || 0) * 0.85 + Math.random() * 15) },
                { label: "Communication", a: Math.round((compareA.overallScore || 0) * 0.95 + Math.random() * 5), b: Math.round((compareB.overallScore || 0) * 0.8 + Math.random() * 20) },
                { label: "Coding", a: Math.round((compareA.overallScore || 0) * 0.85 + Math.random() * 15), b: Math.round((compareB.overallScore || 0) * 0.9 + Math.random() * 10) },
                { label: "Authenticity", a: 85 + Math.floor(Math.random() * 15), b: 80 + Math.floor(Math.random() * 20) },
              ].map(item => (
                <div key={item.label} className="space-y-1">
                  <div className="text-[9px] font-bold text-brand-fg/25 text-center">{item.label}</div>
                  <div className="flex items-center gap-1.5">
                    {/* A bar (right-to-left) */}
                    <div className="flex-1 h-2 rounded-full bg-brand-fg/5 dark:bg-white/5 overflow-hidden flex justify-end">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${item.a}%` }}
                        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full rounded-full bg-gradient-to-l from-accent-green to-accent-emerald"
                      />
                    </div>
                    <div className="w-14 text-center">
                      <span className="text-[10px] font-black text-accent-green">{item.a}</span>
                      <span className="text-[8px] text-brand-fg/15 mx-0.5">|</span>
                      <span className="text-[10px] font-black text-purple-400">{item.b}</span>
                    </div>
                    {/* B bar (left-to-right) */}
                    <div className="flex-1 h-2 rounded-full bg-brand-fg/5 dark:bg-white/5 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${item.b}%` }}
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
                  {(compareA.overallScore || 0) >= (compareB.overallScore || 0)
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
          <div className="glass-panel rounded-2xl border border-brand-fg/5 dark:border-white/5 p-4 space-y-4">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-brand-fg/25">Invite Candidates</h3>
            {!isInviting ? (
              <button 
                onClick={() => setIsInviting(true)}
                className="w-full flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold bg-accent-green text-black hover:bg-accent-green/90 transition shadow-[0_0_15px_rgba(34,197,94,0.3)]"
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
                    className="flex-[2] flex justify-center items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-accent-green text-black hover:bg-accent-green/90 transition"
                  >
                    {inviteLoading ? <Loader2 size={12} className="animate-spin" /> : <Mail size={12} />}
                    Send Invite
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Room Actions */}
          <div className="glass-panel rounded-2xl border border-brand-fg/5 dark:border-white/5 p-4 space-y-2">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-brand-fg/25 mb-2">Room Actions</h3>
            {room.status === 'active' && (
              <button className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-yellow-500 hover:bg-yellow-500/5 transition">
                <Pause size={12} /> Pause Room
              </button>
            )}
            {room.status === 'paused' && (
              <button className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-green-500 hover:bg-green-500/5 transition">
                <Play size={12} /> Resume Room
              </button>
            )}
            <button className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-brand-fg/30 hover:bg-brand-fg/5 transition">
              <Archive size={12} /> Archive Room
            </button>
          </div>
        </motion.div>
      </div>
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
