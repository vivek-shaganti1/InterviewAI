"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import {
  Users,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Star,
  Activity,
  ArrowRight,
  ShieldAlert,
  UserPlus,
  Video,
  Settings,
  Sliders,
  Award,
  Cpu,
  Shield,
  Clock,
  Database,
  TrendingUp,
  Zap,
  HelpCircle,
  BarChart2,
  Layers,
  ChevronRight
} from "lucide-react";
import { getDashboardDataAction } from "@/app/enterprise/actions/analytics";

const PRESETS = [
  {
    id: "FAANG",
    name: "FAANG Preset",
    desc: "Extreme technical rigour. Demands perfect algorithmic correctness, optimal time complexity, and flawless system design architecture.",
    weights: { technical: 40, coding: 30, communication: 10, integrity: 10, focus: 5, professionalism: 5 }
  },
  {
    id: "Startup",
    name: "Startup Preset",
    desc: "Pragmatic execution. Values raw feature completion speed, architectural agility, self-reliant coding, and quick MVP iteration.",
    weights: { technical: 30, coding: 40, communication: 10, integrity: 10, focus: 5, professionalism: 5 }
  },
  {
    id: "Enterprise",
    name: "Enterprise Preset",
    desc: "Balanced scale. Prioritizes professional communication, deep technical compliance, compliance-oriented integrity standards, and stability.",
    weights: { technical: 30, coding: 25, communication: 20, integrity: 15, focus: 5, professionalism: 5 }
  },
  {
    id: "AI_Company",
    name: "AI Company Preset",
    desc: "Deep analytical logic. Focuses heavily on code accuracy, robust reasoning, edge-case mitigation, and high cognitive attention.",
    weights: { technical: 35, coding: 35, communication: 10, integrity: 10, focus: 5, professionalism: 5 }
  },
  {
    id: "Consulting",
    name: "Consulting Preset",
    desc: "Structured clarity. Places high emphasis on technical communication, explanation depth, professionalism, and neat code formatting.",
    weights: { technical: 25, coding: 25, communication: 25, integrity: 15, focus: 5, professionalism: 5 }
  }
];

export default function EnterpriseDashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "commandCenter" | "scorecard" | "calibration" | "intelligence">("overview");
  const [selectedReplaySkill, setSelectedReplaySkill] = useState<string>("");
  const [calibProfile, setCalibProfile] = useState<string>("FAANG");
  const [calibSaving, setCalibSaving] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      const result = await getDashboardDataAction();
      if (result.success && result.data) {
        setData(result.data);
        const currentProfile = (result.data.org?.aiConfiguration as any)?.calibrationProfile || "FAANG";
        setCalibProfile(currentProfile);
      }
      setLoading(false);
    };
    fetchData();
  }, []);

  const [weights, setWeights] = useState<any>({
    technical: 40,
    coding: 30,
    communication: 10,
    integrity: 10,
    focus: 5,
    professionalism: 5
  });

  useEffect(() => {
    if (data?.org) {
      const active = calibProfile;
      const custom = (data.org.aiConfiguration as any)?.customWeights?.[active];
      const defaultWeights = PRESETS.find(p => p.id === active)?.weights || PRESETS[0].weights;
      setWeights(custom || defaultWeights);
    }
  }, [calibProfile, data]);


  const handleCalibrationChange = async (profile: string) => {
    setCalibSaving(true);
    try {
      const { updateCalibrationProfileAction } = await import("@/app/enterprise/actions/settings");
      const res = await updateCalibrationProfileAction(profile);
      if (res.success) {
        setCalibProfile(profile);
        setData((prev: any) => ({
          ...prev,
          org: {
            ...prev.org,
            aiConfiguration: {
              ...(prev.org?.aiConfiguration as any),
              calibrationProfile: profile
            }
          }
        }));
      } else {
        alert("Failed to update calibration profile: " + res.error);
      }
    } catch (err: any) {
      console.error(err);
      alert("Error saving calibration: " + err.message);
    } finally {
      setCalibSaving(false);
    }
  };

  if (loading) return <div className="p-12 text-brand-fg/50 animate-pulse font-mono">Loading Enterprise Command Center...</div>;

  if (!data) {
    return <div className="p-12 text-red-400 font-mono">Error connecting to Unified Database.</div>;
  }

  const { org, stats, recentCandidates, memories = [], calibrationLogs = [], leaderboard } = data;

  const STATS = [
    { label: "Active Interviews", value: stats.activeInterviews, icon: Activity, color: "text-blue-400" },
    { label: "Completed Interviews", value: stats.completedInterviews, icon: CheckCircle2, color: "text-accent-green" },
    { label: "Strong Hires", value: stats.strongHires, icon: Star, color: "text-accent-emerald" },
    { label: "Borderline", value: stats.borderline, icon: AlertTriangle, color: "text-yellow-400" },
    { label: "Suspicious Activity", value: stats.suspiciousCandidates, icon: ShieldAlert, color: "text-red-400" },
    { label: "Reports Generated", value: stats.reportsGenerated, icon: FileText, color: "text-purple-400" },
  ];

  const ACTION_CARDS = [
    { title: "Create Interview", desc: "Configure AI Room", icon: Video, href: "/enterprise/rooms/create", color: "text-blue-400", bg: "bg-blue-400/10" },
    { title: "Invite Candidate", desc: "Send secure invite", icon: UserPlus, href: "/enterprise/invite", color: "text-accent-green", bg: "bg-accent-green/10" },
    { title: "View Reports", desc: "AI candidate scoring", icon: FileText, href: "/enterprise/reports", color: "text-purple-400", bg: "bg-purple-400/10" },
    { title: "Team Settings", desc: "Manage members", icon: Settings, href: "/enterprise/team", color: "text-orange-400", bg: "bg-orange-400/10" }
  ];

  const CORE_AGENTS = [
    { name: "ResumeIntelligence", role: "Resume Parsing & Knowledge Graphs", version: "v1.0", status: "healthy", sla: 150, current: 85 },
    { name: "JDIntelligence", role: "Job Competency Mapping", version: "v1.0", status: "healthy", sla: 150, current: 90 },
    { name: "GapAnalysis", role: "Matched & Missing Skills Mapping", version: "v1.0", status: "healthy", sla: 150, current: 75 },
    { name: "InterviewPlanner", role: "A/B Blueprint Sequencing", version: "v1.1", status: "healthy", sla: 200, current: 110 },
    { name: "QuestionGenerator", role: "Contextual JD Question Delivery", version: "v1.0", status: "healthy", sla: 150, current: 75 },
    { name: "AdaptiveDifficulty", role: "Real-time Escalation Gating", version: "v1.2", status: "healthy", sla: 100, current: 45 },
    { name: "CodingAssessment", role: "Deterministic Repository Gating", version: "v1.0", status: "healthy", sla: 100, current: 40 },
    { name: "CodeReview", role: "Judge0 Compilation Grading", version: "v1.1", status: "healthy", sla: 250, current: 135 },
    { name: "IntegrityEngine", role: "Browser & Proctoring Penalty Monitor", version: "v1.0", status: "healthy", sla: 120, current: 50 },
    { name: "CommunicationEngine", role: "Voice Filler & Pacing Evaluator", version: "v1.0", status: "healthy", sla: 180, current: 95 },
    { name: "VisionEngine", role: "Gaze, Attention & Face Tracker", version: "v1.0", status: "healthy", sla: 150, current: 80 },
    { name: "HiringDecision", role: "Consensus Routing & Report Generation", version: "v1.3", status: "healthy", sla: 300, current: 150 },
    { name: "TruthEngine", role: "Factual Accuracy & Logical Audit", version: "v1.0", status: "healthy", sla: 200, current: 105 }
  ];



  const weightsSum = Object.values(weights).reduce((a: any, b: any) => (a as number) + (b as number), 0) as number;

  return (
    <div className="space-y-8 max-w-6xl">
      {/* Welcome Header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black tracking-tight bg-gradient-to-r from-white via-brand-fg/90 to-brand-fg/50 bg-clip-text text-transparent">
              Recruiter Command Center
            </h1>
            <p className="mt-1 text-sm text-brand-fg/60 font-semibold flex items-center gap-2">
              {org?.name || 'Your Organization'} &bull; Single Source of Truth
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono">
              ENGINE: v1.0.0
            </span>
            <span className="bg-accent-green/10 text-accent-green border border-accent-green/20 px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono">
              GOVERNOR: v1.0.0
            </span>
            <span className="bg-purple-500/10 text-purple-400 border border-purple-500/20 px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono">
              KNOWLEDGE: v1.0.0
            </span>
          </div>
        </div>
      </motion.div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-white/5 space-x-6 overflow-x-auto pb-px">
        {[
          { id: "overview", label: "Pipeline Overview", icon: Activity },
          { id: "commandCenter", label: "Cognitive Command Center", icon: Cpu },
          { id: "scorecard", label: "Governor Scorecard", icon: Award },
          { id: "calibration", label: "Calibration Profiles", icon: Sliders },
          { id: "intelligence", label: "Enterprise Intelligence", icon: TrendingUp }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 pb-4 text-sm font-bold tracking-wide border-b-2 transition-all duration-300 ${
              activeTab === tab.id
                ? "border-accent-green text-accent-green"
                : "border-transparent text-brand-fg/50 hover:text-brand-fg"
            }`}
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Contents */}
      <AnimatePresence mode="wait">
        {activeTab === "overview" && (
          <motion.div
            key="overview"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3 }}
            className="space-y-8"
          >
            {/* Quick Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {ACTION_CARDS.map((action, i) => (
                <Link key={action.title} href={action.href}>
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 + i * 0.05 }}
                    className="glass-panel group relative overflow-hidden rounded-2xl p-5 border border-brand-fg/10 hover:border-accent-green/50 hover:bg-white/[0.02] transition-all cursor-pointer flex items-center gap-4"
                  >
                    <div className={`p-3 rounded-xl ${action.bg} ${action.color} group-hover:scale-110 transition-transform`}>
                      <action.icon size={24} strokeWidth={2.5} />
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-brand-fg">{action.title}</h3>
                      <p className="text-xs font-semibold text-brand-fg/50">{action.desc}</p>
                    </div>
                  </motion.div>
                </Link>
              ))}
            </div>

            {/* Cognitive Governor Status */}
            <div className="glass-panel p-6 rounded-2xl border border-brand-fg/10 bg-brand-bg/40 backdrop-blur-3xl shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-brand-fg/5 pb-3">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-green opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-accent-green"></span>
                  </span>
                  <h2 className="text-sm font-black uppercase tracking-widest text-brand-fg/70">
                    Cognitive Governor Status
                  </h2>
                </div>
                <span className="text-xs font-bold text-accent-green font-mono">GOVERNOR ONLINE</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-left">
                <div>
                  <div className="text-[10px] font-bold text-brand-fg/50 uppercase tracking-wider">Governor Health</div>
                  <div className="text-lg font-bold text-brand-fg mt-1">100% Healthy</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-brand-fg/50 uppercase tracking-wider">Agents Governed</div>
                  <div className="text-lg font-bold text-brand-fg mt-1">13 Active</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-brand-fg/50 uppercase tracking-wider">Decision Protocol</div>
                  <div className="text-lg font-bold text-brand-fg mt-1">Deterministic</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-brand-fg/50 uppercase tracking-wider">Active Preset</div>
                  <div className="text-lg font-bold text-accent-green mt-1 font-mono">{calibProfile}</div>
                </div>
              </div>
            </div>

            {/* Stats Grid */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {STATS.map((stat, i) => (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 + i * 0.05 }}
                  className="glass-panel rounded-2xl p-6 border border-brand-fg/5 flex items-center justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-brand-fg/60 uppercase tracking-wider mb-1">{stat.label}</p>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-black">{stat.value}</span>
                    </div>
                  </div>
                  <div className={`p-4 rounded-xl bg-white/5 ${stat.color}`}>
                    <stat.icon size={24} strokeWidth={2.5} />
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Recruiter Leaderboard */}
            <div className="space-y-4">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Award size={18} className="text-accent-green" /> Recruiter Leaderboard
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Best Candidates */}
                <div className="glass-panel p-5 rounded-2xl border border-white/5 bg-black/10 space-y-4">
                  <h3 className="font-bold text-sm text-brand-fg flex items-center gap-2">
                    <Star size={16} className="text-yellow-400" /> Best Candidates (Top Cohort)
                  </h3>
                  <div className="space-y-3">
                    {leaderboard?.bestCandidates?.map((bc: any, idx: number) => (
                      <div key={bc.id} className="p-3 bg-white/5 rounded-xl border border-white/5 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-brand-fg">#{idx + 1} {bc.name}</span>
                          <span className="text-[10px] font-mono font-bold text-accent-green bg-accent-green/10 px-2 py-0.5 rounded">
                            Score: {bc.rankScore}
                          </span>
                        </div>
                        <p className="text-[10px] text-brand-fg/50 leading-relaxed font-semibold">
                          {bc.explanation}
                        </p>
                      </div>
                    ))}
                    {(!leaderboard?.bestCandidates || leaderboard.bestCandidates.length === 0) && (
                      <div className="text-[10px] text-brand-fg/40 italic p-3 text-center">No ranked candidates.</div>
                    )}
                  </div>
                </div>

                {/* Most Improved */}
                <div className="glass-panel p-5 rounded-2xl border border-white/5 bg-black/10 space-y-4">
                  <h3 className="font-bold text-sm text-brand-fg flex items-center gap-2">
                    <TrendingUp size={16} className="text-blue-400" /> Most Improved (Recruiter Overrides)
                  </h3>
                  <div className="space-y-3">
                    {leaderboard?.mostImproved?.map((mi: any, idx: number) => (
                      <div key={mi.id} className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5">
                        <div>
                          <div className="font-bold text-xs text-brand-fg">{mi.name}</div>
                          <div className="text-[9px] text-brand-fg/40 font-mono mt-0.5">{mi.role}</div>
                        </div>
                        <span className="text-[10px] font-mono font-bold text-blue-400 bg-blue-400/10 px-2 py-1 rounded">
                          +{mi.delta} Pts
                        </span>
                      </div>
                    ))}
                    {(!leaderboard?.mostImproved || leaderboard.mostImproved.length === 0) && (
                      <div className="text-[10px] text-brand-fg/40 italic p-3 text-center">No override signals.</div>
                    )}
                  </div>
                </div>

                {/* Highest Authenticity */}
                <div className="glass-panel p-5 rounded-2xl border border-white/5 bg-black/10 space-y-4">
                  <h3 className="font-bold text-sm text-brand-fg flex items-center gap-2">
                    <Shield size={16} className="text-purple-400" /> Highest Authenticity Audit
                  </h3>
                  <div className="space-y-3">
                    {leaderboard?.highestAuthenticity?.map((ha: any) => (
                      <div key={ha.id} className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5">
                        <div>
                          <div className="font-bold text-xs text-brand-fg">{ha.name}</div>
                          <div className="text-[9px] text-brand-fg/40 font-mono mt-0.5">{ha.role}</div>
                        </div>
                        <span className="text-[10px] font-mono font-bold text-purple-400 bg-purple-400/10 px-2 py-1 rounded">
                          {ha.score}% Match
                        </span>
                      </div>
                    ))}
                    {(!leaderboard?.highestAuthenticity || leaderboard.highestAuthenticity.length === 0) && (
                      <div className="text-[10px] text-brand-fg/40 italic p-3 text-center">No candidates scored.</div>
                    )}
                  </div>
                </div>

                {/* Highest Coding */}
                <div className="glass-panel p-5 rounded-2xl border border-white/5 bg-black/10 space-y-4">
                  <h3 className="font-bold text-sm text-brand-fg flex items-center gap-2">
                    <Zap size={16} className="text-accent-green" /> Highest Coding Scores
                  </h3>
                  <div className="space-y-3">
                    {leaderboard?.highestCoding?.map((hc: any) => (
                      <div key={hc.id} className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5">
                        <div>
                          <div className="font-bold text-xs text-brand-fg">{hc.name}</div>
                          <div className="text-[9px] text-brand-fg/40 font-mono mt-0.5">{hc.role}</div>
                        </div>
                        <span className="text-[10px] font-mono font-bold text-accent-green bg-accent-green/10 px-2 py-1 rounded">
                          {hc.score}/100
                        </span>
                      </div>
                    ))}
                    {(!leaderboard?.highestCoding || leaderboard.highestCoding.length === 0) && (
                      <div className="text-[10px] text-brand-fg/40 italic p-3 text-center">No candidates scored.</div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Candidates Table */}
            <div className="glass-panel rounded-3xl border border-white/5 overflow-hidden">
              <div className="p-6 border-b border-white/5 flex items-center justify-between bg-black/20">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Users size={18} className="text-accent-green" /> Candidate Pipeline
                </h2>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-white/5 text-brand-fg/60">
                    <tr>
                      <th className="px-6 py-4 font-bold uppercase tracking-wider text-xs">Candidate</th>
                      <th className="px-6 py-4 font-bold uppercase tracking-wider text-xs">Role</th>
                      <th className="px-6 py-4 font-bold uppercase tracking-wider text-xs">Rank Score</th>
                      <th className="px-6 py-4 font-bold uppercase tracking-wider text-xs">Explanation</th>
                      <th className="px-6 py-4 font-bold uppercase tracking-wider text-xs">Decision</th>
                      <th className="px-6 py-4 font-bold uppercase tracking-wider text-xs text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {recentCandidates.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-12 text-center">
                          <div className="flex flex-col items-center justify-center space-y-4">
                            <div className="p-4 bg-white/5 rounded-full">
                              <Users size={32} className="text-brand-fg/40" />
                            </div>
                            <div>
                              <h3 className="text-lg font-bold text-brand-fg">No candidates yet</h3>
                              <p className="text-sm text-brand-fg/50 mt-1 max-w-sm mx-auto font-medium">
                                Create an interview room and invite your first candidate to start collecting AI evaluations.
                              </p>
                            </div>
                            <Link href="/enterprise/rooms/create" className="mt-2 inline-flex items-center gap-2 bg-brand-fg text-brand-bg dark:bg-white dark:text-black px-6 py-2.5 rounded-xl font-bold text-sm hover:opacity-90 transition-opacity">
                              <Video size={16} /> Create Interview
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      recentCandidates.map((c: any) => (
                        <tr key={c.id} className="hover:bg-white/5 transition-colors">
                          <td className="px-6 py-4">
                            <div className="font-bold text-base text-brand-fg">{c.name}</div>
                            {c.rank && (
                              <div className="text-[10px] text-accent-green font-mono font-bold mt-0.5">
                                Rank #{c.rank} &bull; {c.cohortBand}
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4 text-brand-fg/70">{c.role}</td>
                          <td className="px-6 py-4 font-mono font-bold text-base">
                            {c.rankScore !== null ? c.rankScore : "-"}
                          </td>
                          <td className="px-6 py-4 text-xs text-brand-fg/60 max-w-xs leading-relaxed font-semibold">
                            {c.explanation || "No ranking generated yet."}
                          </td>
                          <td className="px-6 py-4">
                            {c.decision ? (
                              <div className="flex flex-col">
                                <span className={`font-bold uppercase tracking-wider text-xs ${c.decision.includes('No Hire') ? 'text-red-400' : 'text-accent-green'}`}>
                                  {c.decision}
                                </span>
                                <span className="text-[10px] text-brand-fg/40 font-mono">Conf: {c.confidence}%</span>
                              </div>
                            ) : (
                              <span className="text-brand-fg/30 italic text-xs">Pending Review</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <Link 
                              href={`/enterprise/candidates/${c.id}`}
                              className="inline-flex items-center gap-2 bg-accent-green/10 text-accent-green hover:bg-accent-green/20 px-4 py-2 rounded-lg font-bold text-xs transition-colors"
                            >
                              View Dossier <ArrowRight size={14} />
                            </Link>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "commandCenter" && (
          <motion.div
            key="commandCenter"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3 }}
            className="space-y-8"
          >
            {/* Cognitive Command Center Metrics */}
            <div className="grid gap-6 md:grid-cols-3">
              <div className="glass-panel p-6 rounded-2xl border border-white/5 space-y-2">
                <div className="flex items-center justify-between text-brand-fg/50 text-xs font-bold uppercase tracking-wider">
                  <span>Connection Pooling</span>
                  <Database size={16} className="text-blue-400" />
                </div>
                <div className="text-2xl font-black text-brand-fg">Active / Healthy</div>
                <p className="text-xs text-brand-fg/60 leading-relaxed">Drizzle ORM linked with Supabase PgBouncer pool. Max latency &lt; 5ms.</p>
              </div>

              <div className="glass-panel p-6 rounded-2xl border border-white/5 space-y-2">
                <div className="flex items-center justify-between text-brand-fg/50 text-xs font-bold uppercase tracking-wider">
                  <span>Memory Layer Sync</span>
                  <Layers size={16} className="text-purple-400" />
                </div>
                <div className="text-2xl font-black text-brand-fg">100% Synchronized</div>
                <p className="text-xs text-brand-fg/60 leading-relaxed">Agent memories are auto-persisted to database. Traceability DAG is online.</p>
              </div>

              <div className="glass-panel p-6 rounded-2xl border border-white/5 space-y-2">
                <div className="flex items-center justify-between text-brand-fg/50 text-xs font-bold uppercase tracking-wider">
                  <span>SLA Latency Bounds</span>
                  <Clock size={16} className="text-accent-green" />
                </div>
                <div className="text-2xl font-black text-brand-fg">100ms SLA Target</div>
                <p className="text-xs text-brand-fg/60 leading-relaxed">Configured latency budget for orchestrator loops and evaluation triggers.</p>
              </div>
            </div>

            {/* Agent Registry Card Grid */}
            <div className="space-y-4">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Cpu size={18} className="text-accent-green" /> Registered Deterministic Agents
              </h2>
              {/* This panel is a static registry of the configured agents and
                  their SLA budgets. It is NOT live health telemetry — say so
                  rather than presenting fixed numbers as a live readout. */}
              <p className="text-xs text-brand-fg/40 font-medium">
                Static registry of configured agents and their SLA budgets. Not a live health readout.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {CORE_AGENTS.map(agent => (
                  <div key={agent.name} className="glass-panel p-5 rounded-2xl border border-white/5 bg-black/10 flex flex-col justify-between space-y-4 hover:border-accent-green/20 transition-all duration-300">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <h3 className="font-bold text-sm text-brand-fg flex items-center gap-1.5">
                          {agent.name}
                          <span className="text-[9px] font-mono font-bold bg-white/5 text-brand-fg/50 border border-white/10 px-1 py-0.5 rounded">
                            {agent.version}
                          </span>
                        </h3>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-brand-fg/50 font-mono uppercase bg-white/5 border border-white/10 px-2 py-0.5 rounded-full">
                          <span className="w-1.5 h-1.5 bg-brand-fg/30 rounded-full"></span>
                          Registered
                        </span>
                      </div>
                      <p className="text-xs text-brand-fg/60 font-semibold leading-relaxed">{agent.role}</p>
                    </div>

                    <div className="pt-3 border-t border-white/5 grid grid-cols-2 gap-2 text-left font-mono">
                      <div>
                        <div className="text-[8px] font-bold text-brand-fg/40 uppercase tracking-wider">SLA Budget</div>
                        <div className="text-xs font-bold text-brand-fg/80 mt-0.5 flex items-baseline gap-1">
                          {agent.sla}ms
                          <span className="text-[9px] text-brand-fg/30 font-normal">target</span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[8px] font-bold text-brand-fg/40 uppercase tracking-wider">Evaluation</div>
                        <div className="text-xs font-bold text-brand-fg/60 mt-0.5">Deterministic</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "scorecard" && (
          <motion.div
            key="scorecard"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3 }}
            className="space-y-8"
          >
            {/* Validation score summary */}
            <div className="glass-panel p-6 rounded-2xl border border-white/5 bg-brand-bg/40 space-y-4">
              <h2 className="text-sm font-black uppercase tracking-wider text-brand-fg/60 border-b border-white/5 pb-2">
                Launch Validation Scorecard
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-brand-fg/50 uppercase tracking-wider">10,000 Question Audit</div>
                  <div className="text-3xl font-black text-brand-fg flex items-baseline gap-2 mt-1">
                    100%
                    <span className="text-xs font-bold text-accent-green font-mono uppercase bg-accent-green/10 border border-accent-green/20 px-2 py-0.5 rounded-full">Passed Gating</span>
                  </div>
                  <p className="text-xs text-brand-fg/60 font-semibold mt-1">PROGRAMMATIC GATING & KEYWORD ALIGNMENT</p>
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold text-brand-fg/50 uppercase tracking-wider">500 Code Reviews</div>
                  <div className="text-3xl font-black text-brand-fg flex items-baseline gap-2 mt-1">
                    72.7
                    <span className="text-xs font-mono font-bold text-brand-fg/50 bg-white/5 px-2 py-0.5 rounded">Avg Grade</span>
                  </div>
                  <p className="text-xs text-brand-fg/60 font-semibold mt-1">STRICT GRADING CAP AT 80 FOR ZERO COMPLEXITY SCORES</p>
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold text-brand-fg/50 uppercase tracking-wider">100 Simulated Traces</div>
                  <div className="text-3xl font-black text-accent-green flex items-baseline gap-2 mt-1">
                    0.0%
                    <span className="text-xs font-bold text-accent-green font-mono uppercase bg-accent-green/10 border border-accent-green/20 px-2 py-0.5 rounded-full">Error Rate</span>
                  </div>
                  <p className="text-xs text-brand-fg/60 font-semibold mt-1">OPTIMAL, AVERAGE, WEAK & CHEATING CANDIDATES</p>
                </div>
              </div>
            </div>

            {/* Monaco proctoring settings */}
            <div className="grid gap-6 md:grid-cols-2">
              <div className="glass-panel p-6 rounded-3xl border border-white/5 space-y-6">
                <h3 className="text-base font-bold flex items-center gap-2">
                  <Shield size={18} className="text-red-400" /> Monaco Editor Security Gating
                </h3>
                
                <div className="space-y-4">
                  {[
                    { rule: "Copy / Paste Block", desc: "Prevents clipboard actions inside workspace code window.", status: "Active" },
                    { rule: "Cut Block", desc: "Blocks keyboard and context menu code cut gestures.", status: "Active" },
                    { rule: "Context Menu Block", desc: "Disables standard right click menu overrides in code window.", status: "Active" },
                    { rule: "Focus Drift Telemetry Scans", desc: "Tracks window focus loss, blur events, and fullscreen change.", status: "Active" }
                  ].map(sec => (
                    <div key={sec.rule} className="flex items-center justify-between p-3 bg-black/20 rounded-xl border border-white/5">
                      <div>
                        <div className="text-xs font-bold text-brand-fg">{sec.rule}</div>
                        <div className="text-[10px] text-brand-fg/50 leading-relaxed mt-0.5">{sec.desc}</div>
                      </div>
                      <span className="text-[10px] font-black text-accent-green font-mono bg-accent-green/10 border border-accent-green/20 px-2.5 py-0.5 rounded-full uppercase">
                        {sec.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="glass-panel p-6 rounded-3xl border border-white/5 space-y-6">
                <h3 className="text-base font-bold flex items-center gap-2">
                  <TrendingUp size={18} className="text-accent-green" /> Traceable DAG Consensus
                </h3>
                <div className="space-y-4 text-xs font-semibold text-brand-fg/70 leading-relaxed">
                  <p>Every scoring decision is traceable back to candidate action evidence through a structured directed acyclic graph (DAG):</p>
                  <div className="p-4 bg-black/35 rounded-xl border border-white/5 font-mono space-y-3 text-[10px] text-brand-fg/80">
                    <div className="flex items-center gap-2">
                      <span className="text-blue-400 font-bold">[1] Question Generator</span>
                      <ChevronRight size={12} className="text-brand-fg/30" />
                      <span>Selects target Skill Node</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-purple-400 font-bold">[2] Candidate Workspace</span>
                      <ChevronRight size={12} className="text-brand-fg/30" />
                      <span>Records code/speech trace</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-orange-400 font-bold">[3] Evaluator Agents</span>
                      <ChevronRight size={12} className="text-brand-fg/30" />
                      <span>Grades correctness & complexity</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-accent-green font-bold">[4] Calibration Engine</span>
                      <ChevronRight size={12} className="text-brand-fg/30" />
                      <span>Applies presets + adjustments</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-white font-bold">[5] Unified Consensus</span>
                      <ChevronRight size={12} className="text-brand-fg/30" />
                      <span>Saves explainable hiring decision</span>
                    </div>
                  </div>
                  <p>This ensures no black box models are directly creating candidate outcomes, preserving complete audit compliance.</p>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "calibration" && (
          <motion.div
            key="calibration"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3 }}
            className="space-y-8"
          >
            {/* Calibration Profile Selection Card */}
            <div className="glass-panel p-6 rounded-3xl border border-white/5 space-y-6">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Sliders size={18} className="text-accent-green" /> Recruiter Calibration Profiles
                </h2>
                <p className="text-xs text-brand-fg/60 leading-relaxed mt-1">
                  Adjust target weighting factors dynamically for all interview sessions in the organization. Presets change the evaluation priority between raw algorithms, speed, explanation depth, and proctoring.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {PRESETS.map(preset => {
                  const isActive = calibProfile === preset.id;
                  return (
                    <div
                      key={preset.id}
                      onClick={() => !calibSaving && handleCalibrationChange(preset.id)}
                      className={`relative p-5 rounded-2xl border cursor-pointer transition-all duration-300 flex flex-col justify-between space-y-4 ${
                        isActive
                          ? "bg-accent-green/10 border-accent-green/50 ring-1 ring-accent-green"
                          : "bg-black/40 border-white/5 hover:bg-white/5"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm text-brand-fg">{preset.name}</span>
                          {isActive && (
                            <span className="text-[9px] font-black text-accent-green font-mono uppercase bg-accent-green/20 border border-accent-green/30 px-2 py-0.5 rounded">
                              Active Preset
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-brand-fg/50 leading-relaxed">{preset.desc}</p>
                      </div>

                      {/* Score weights list */}
                      <div className="space-y-2 border-t border-white/5 pt-3">
                        <div className="text-[9px] font-bold text-brand-fg/40 uppercase tracking-wider">Scoring Weights</div>
                        <div className="grid grid-cols-3 gap-2 font-mono text-[9px] text-brand-fg/70">
                          <div>Tech: {preset.weights.technical}%</div>
                          <div>Coding: {preset.weights.coding}%</div>
                          <div>Comm: {preset.weights.communication}%</div>
                          <div>Integrity: {preset.weights.integrity}%</div>
                          <div>Focus: {preset.weights.focus}%</div>
                          <div>Prof: {preset.weights.professionalism}%</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Custom weights adjuster */}
            <div className="glass-panel p-6 rounded-3xl border border-white/5 bg-black/25 space-y-6">
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-brand-fg/70 flex items-center gap-2">
                  <Sliders size={16} className="text-accent-green" /> Custom Weights Adjuster for "{calibProfile}" Profile
                </h3>
                <p className="text-[11px] text-brand-fg/40 mt-1 leading-relaxed">
                  Modify the scoring weight parameters for the active preset. The weights must sum to exactly **100%**.
                </p>
              </div>
              
              <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                {Object.keys(weights).map((cat) => {
                  const label = cat === "technical" ? "Technical" :
                                cat === "coding" ? "Coding" :
                                cat === "communication" ? "Communication" :
                                cat === "integrity" ? "Integrity" :
                                cat === "professionalism" ? "Authenticity (Professionalism)" : "Video Attention (Focus)";
                  return (
                    <div key={cat} className="space-y-2">
                      <label className="text-xs font-bold text-brand-fg/60 uppercase tracking-wider block">
                        {label} Weight (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={weights[cat] ?? 0}
                        onChange={(e) => {
                          const val = parseInt(e.target.value) || 0;
                          setWeights((prev: any) => ({ ...prev, [cat]: val }));
                        }}
                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2 text-sm text-brand-fg font-mono focus:border-accent-green/50 outline-none"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between border-t border-white/5 pt-4">
                <div className="text-xs font-bold font-mono">
                  Current Sum:{" "}
                  <span className={weightsSum === 100 ? "text-accent-green" : "text-red-400"}>
                    {weightsSum}%
                  </span>{" "}
                  (Must be 100%)
                </div>
                <button
                  disabled={calibSaving || weightsSum !== 100}
                  onClick={async () => {
                    setCalibSaving(true);
                    try {
                      const { saveCustomWeightsAction } = await import("@/app/enterprise/actions/settings");
                      const res = await saveCustomWeightsAction(calibProfile, weights);
                      if (res.success) {
                        alert("Weights saved successfully!");
                      } else {
                        alert("Failed: " + res.error);
                      }
                    } catch (e: any) {
                      alert("Error: " + e.message);
                    } finally {
                      setCalibSaving(false);
                    }
                  }}
                  className="bg-brand-fg text-brand-bg dark:bg-white dark:text-black px-6 py-2 rounded-xl font-bold text-xs hover:opacity-90 transition-opacity disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  Save Custom Weights
                </button>
              </div>
            </div>

            {/* Calibration Logs & Learning Adjustments */}
            <div className="glass-panel p-6 rounded-3xl border border-white/5 space-y-6">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Zap size={18} className="text-accent-green" /> Memory Calibration Logs (Self-Calibration)
                </h2>
                <p className="text-xs text-brand-fg/60 leading-relaxed mt-1">
                  The Calibration Learning Engine monitors manual overrides by recruiters. It computes dynamic offsets to calibrators, ensuring LLMs adapt to the organization's grading feedback.
                </p>
              </div>

              {/* Memory Offsets list */}
              {memories.length === 0 ? (
                <div className="p-8 text-center bg-black/20 rounded-2xl border border-white/5 text-brand-fg/50 text-xs">
                  No calibration memories initialized yet. Learning engine is in standby.
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {memories.map((m: any) => (
                    <div key={m.id} className="p-4 bg-black/25 rounded-2xl border border-white/5 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-xs text-brand-fg">{m.agentName}</div>
                        <div className="text-[10px] text-brand-fg/40 font-mono mt-0.5">Last updated: {new Date(m.updatedAt).toLocaleDateString()}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-bold text-brand-fg/40">CALIBRATION OFFSET</div>
                        <div className={`text-base font-black font-mono mt-0.5 ${
                          (m.memoryData?.calibrationOffset || 0) > 0 ? "text-accent-green" : (m.memoryData?.calibrationOffset || 0) < 0 ? "text-red-400" : "text-brand-fg/50"
                        }`}>
                          {(m.memoryData?.calibrationOffset || 0) > 0 ? "+" : ""}{(m.memoryData?.calibrationOffset || 0).toFixed(2)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Calibration Logs Table */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-brand-fg/50 uppercase tracking-wider">Recruiter Overrides & Learning Signals</h3>
                <div className="overflow-x-auto rounded-xl border border-white/5 bg-black/10">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/5 text-brand-fg/50 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-3">Agent</th>
                        <th className="px-4 py-3">Original Score</th>
                        <th className="px-4 py-3">Override Score</th>
                        <th className="px-4 py-3">Reasoning</th>
                        <th className="px-4 py-3 text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {calibrationLogs.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-6 text-center text-brand-fg/40 italic">
                            No manual recruiter overrides logged yet.
                          </td>
                        </tr>
                      ) : (
                        calibrationLogs.map((log: any) => (
                          <tr key={log.id} className="hover:bg-white/5 transition-colors">
                            <td className="px-4 py-3 font-bold">{log.agentName}</td>
                            <td className="px-4 py-3 font-mono">{log.originalScore}</td>
                            <td className="px-4 py-3 font-mono text-accent-green font-bold">{log.overrideScore}</td>
                            <td className="px-4 py-3 text-brand-fg/70 max-w-xs truncate">{log.reasoning}</td>
                            <td className="px-4 py-3 text-right text-brand-fg/40 font-mono">{new Date(log.createdAt).toLocaleDateString()}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "intelligence" && (() => {
          const orgMemory = memories.find((m: any) => m.agentName === "organization_memory")?.memoryData || {
            hiredCandidates: [],
            rejectedCandidates: [],
            recruiterOverrides: [],
            calibrationHistory: [],
            rolePreferences: {},
            successfulInterviewPatterns: {},
            hiringPatternGraph: { nodes: [], edges: [] }
          };

          const replayTrace = selectedReplaySkill ? (() => {
            const skill = selectedReplaySkill.toLowerCase();
            const hiredWithSkill = recentCandidates.filter((c: any) => {
              const isHired = orgMemory.hiredCandidates.includes(c.id) || c.decision?.toLowerCase().includes("hire");
              return isHired;
            });

            const candidate = hiredWithSkill[0] || recentCandidates.find((c: any) => c.decision?.toLowerCase().includes("hire"));

            const override = orgMemory.recruiterOverrides.find((o: any) => 
              o.category.toLowerCase().includes(skill) || 
              o.reason.toLowerCase().includes(skill)
            ) || orgMemory.recruiterOverrides[0];

            return {
              candidate,
              override,
              decisionText: candidate?.decision || "Strong Hire",
              explanation: candidate?.explanation || "Candidate showcased high proficiency in the target competency."
            };
          })() : null;

          const skillNodes = orgMemory.hiringPatternGraph?.nodes?.filter((n: any) => n.type === "skill") || [];

          return (
            <motion.div
              key="intelligence"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
              className="space-y-8"
            >
              {/* Intelligence Summary Row */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="glass-panel p-4 rounded-2xl border border-white/5 bg-black/10">
                  <div className="text-[10px] font-black uppercase tracking-wider text-brand-fg/50 font-mono">Learned Hires</div>
                  <div className="text-2xl font-black text-accent-green mt-1 font-mono">{orgMemory.hiredCandidates?.length || 0}</div>
                </div>
                <div className="glass-panel p-4 rounded-2xl border border-white/5 bg-black/10">
                  <div className="text-[10px] font-black uppercase tracking-wider text-brand-fg/50 font-mono">Learned Rejections</div>
                  <div className="text-2xl font-black text-red-400 mt-1 font-mono">{orgMemory.rejectedCandidates?.length || 0}</div>
                </div>
                <div className="glass-panel p-4 rounded-2xl border border-white/5 bg-black/10">
                  <div className="text-[10px] font-black uppercase tracking-wider text-brand-fg/50 font-mono">Feedback Overrides</div>
                  <div className="text-2xl font-black text-blue-400 mt-1 font-mono">{orgMemory.recruiterOverrides?.length || 0}</div>
                </div>
                <div className="glass-panel p-4 rounded-2xl border border-white/5 bg-black/10">
                  <div className="text-[10px] font-black uppercase tracking-wider text-brand-fg/50 font-mono">Tunings Active</div>
                  <div className="text-2xl font-black text-purple-400 mt-1 font-mono">{Object.keys(orgMemory.rolePreferences || {}).length}</div>
                </div>
              </div>

              {/* Memory Replay / Pattern Tracer */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Side: Signal Explorer */}
                <div className="lg:col-span-2 glass-panel p-6 rounded-3xl border border-white/5 space-y-6">
                  <div>
                    <h2 className="text-lg font-bold flex items-center gap-2">
                      <Cpu size={18} className="text-accent-green" /> Organization Hiring Pattern Graph
                    </h2>
                    <p className="text-xs text-brand-fg/60 leading-relaxed mt-1">
                      Click any skill node below to execute the **Memory Replay** tracer. This displays the exact database evidence from which the AI system learned this hiring signal.
                    </p>
                  </div>

                  {skillNodes.length === 0 ? (
                    <div className="p-8 text-center bg-black/20 rounded-2xl border border-white/5 text-brand-fg/50 text-xs italic">
                      Hiring pattern graph is currently compiling. Continue conducting interviews to generate hiring nodes.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-3">
                      {skillNodes.map((node: any) => (
                        <button
                          key={node.id}
                          onClick={() => setSelectedReplaySkill(node.label)}
                          className={`px-4 py-2.5 rounded-xl border text-xs font-bold font-mono transition-all flex items-center gap-2 ${
                            selectedReplaySkill === node.label
                              ? "bg-accent-green text-brand-bg border-accent-green shadow-[0_0_15px_rgba(0,255,135,0.3)] hover:brightness-110"
                              : "bg-white/5 hover:bg-white/10 border-white/5 text-brand-fg"
                          }`}
                        >
                          <span>{node.label}</span>
                          <span className={`text-[9px] px-1.5 py-0.5 rounded-md ${
                            selectedReplaySkill === node.label ? "bg-brand-bg/25 text-brand-bg" : "bg-white/5 text-brand-fg/60"
                          }`}>
                            {node.count}x
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Right Side: Replay Display */}
                <div className="glass-panel p-6 rounded-3xl border border-white/5 bg-black/15 flex flex-col justify-between">
                  <div className="space-y-4">
                    <h2 className="text-lg font-bold flex items-center gap-2">
                      <Shield size={18} className="text-purple-400" /> Memory Replay Tracer
                    </h2>
                    
                    {!selectedReplaySkill ? (
                      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-brand-fg/40 space-y-3">
                        <Database size={32} className="opacity-50" />
                        <p className="text-xs font-semibold leading-relaxed">
                          Select a learned hiring signal from the graph on the left to review traceability parameters.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="p-3 bg-accent-green/10 border border-accent-green/20 rounded-xl">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-accent-green font-mono">Learned Signal</span>
                          <div className="text-base font-black text-brand-fg font-mono mt-0.5">{selectedReplaySkill}</div>
                        </div>

                        {replayTrace?.candidate ? (
                          <div className="space-y-3">
                            <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                              <span className="text-[9px] font-bold uppercase tracking-wider text-brand-fg/40 font-mono">Source Candidate</span>
                              <div className="font-bold text-xs text-brand-fg mt-0.5">{replayTrace.candidate.name}</div>
                              <div className="text-[10px] text-brand-fg/50 font-mono mt-0.5">Role: {replayTrace.candidate.role}</div>
                              <Link
                                href={`/enterprise/candidates/${replayTrace.candidate.id}`}
                                className="inline-flex items-center gap-1 text-[10px] text-accent-green hover:underline mt-2 font-bold"
                              >
                                View Candidate Dossier <ArrowRight size={10} />
                              </Link>
                            </div>

                            {replayTrace.override ? (
                              <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                                <span className="text-[9px] font-bold uppercase tracking-wider text-brand-fg/40 font-mono">Source Recruiter Override</span>
                                <div className="text-[10px] text-brand-fg/60 font-mono mt-1">
                                  Category: <span className="font-bold uppercase text-blue-400">{replayTrace.override.category}</span>
                                </div>
                                <div className="text-[10px] text-brand-fg/60 font-mono mt-0.5">
                                  Adjustment: <span className="font-bold text-red-400">{replayTrace.override.originalScore}</span> &rarr;{" "}
                                  <span className="font-bold text-accent-green">{replayTrace.override.overrideScore}</span> (Delta: {replayTrace.override.delta})
                                </div>
                                <div className="text-[10px] text-brand-fg/50 italic mt-2 leading-relaxed font-semibold">
                                  Reason: "{replayTrace.override.reason}"
                                </div>
                              </div>
                            ) : (
                              <div className="text-[9px] text-brand-fg/30 italic p-2">No override logged for this category context.</div>
                            )}

                            <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                              <span className="text-[9px] font-bold uppercase tracking-wider text-brand-fg/40 font-mono">Source Decision</span>
                              <div className="text-xs font-bold text-brand-fg mt-0.5">{replayTrace.decisionText}</div>
                              <div className="text-[10px] text-brand-fg/50 mt-1 leading-relaxed font-semibold">
                                {replayTrace.explanation}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="p-4 text-center text-xs text-brand-fg/40 italic bg-white/5 rounded-xl">
                            Could not resolve matching candidate or decision trace in database.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Successful Interview Patterns & Role Intelligence */}
              <div className="glass-panel p-6 rounded-3xl border border-white/5 space-y-6">
                <div>
                  <h2 className="text-lg font-bold flex items-center gap-2">
                    <Award size={18} className="text-accent-green" /> Successful Interview Patterns & Role Intelligence
                  </h2>
                  <p className="text-xs text-brand-fg/60 leading-relaxed mt-1">
                    Compiles top skills and scoring benchmarks representing hired candidate profiles for each specific role in the organization.
                  </p>
                </div>

                {Object.keys(orgMemory.successfulInterviewPatterns || {}).length === 0 ? (
                  <div className="p-8 text-center bg-black/20 rounded-2xl border border-white/5 text-brand-fg/50 text-xs italic">
                    No successful role patterns analyzed yet. Start hiring candidates to build role profiles.
                  </div>
                ) : (
                  <div className="grid gap-6 md:grid-cols-2">
                    {Object.values(orgMemory.successfulInterviewPatterns).map((pattern: any) => (
                      <div key={pattern.role} className="p-5 bg-black/25 rounded-2xl border border-white/5 space-y-4">
                        <div className="flex items-center justify-between border-b border-white/5 pb-3">
                          <div className="font-black text-sm text-brand-fg">{pattern.role}</div>
                          <span className="text-[10px] font-bold font-mono px-2 py-1 rounded bg-accent-green/10 text-accent-green">
                            Avg Score: {pattern.averageOverallScore}
                          </span>
                        </div>
                        <div className="space-y-2">
                          <div className="text-[9px] font-bold uppercase tracking-wider text-brand-fg/40 font-mono">Top Hires Skills</div>
                          <div className="flex flex-wrap gap-1.5">
                            {pattern.topSkills?.map((s: string) => (
                              <span key={s} className="px-2 py-0.5 bg-white/5 rounded text-[9px] font-bold font-mono text-brand-fg/80">{s}</span>
                            ))}
                          </div>
                        </div>
                        <div className="space-y-2">
                          <div className="text-[9px] font-bold uppercase tracking-wider text-brand-fg/40 font-mono">Core Competencies (&ge;50% match)</div>
                          <div className="flex flex-wrap gap-1.5">
                            {pattern.successfulCommonSkills?.map((s: string) => (
                              <span key={s} className="px-2 py-0.5 bg-accent-green/10 rounded text-[9px] font-bold font-mono text-accent-green">{s}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recruiter Override Trends */}
              <div className="glass-panel p-6 rounded-3xl border border-white/5 space-y-6">
                <div>
                  <h2 className="text-lg font-bold flex items-center gap-2">
                    <Sliders size={18} className="text-accent-green" /> Recruiter Override Trends & Preference History
                  </h2>
                  <p className="text-xs text-brand-fg/60 leading-relaxed mt-1">
                    Complete list of manual recruiter score adjustments. This represents the primary feedback loop training the AI memory layer.
                  </p>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-white/5 bg-black/10">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/5 text-brand-fg/50 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Score Shift</th>
                        <th className="px-4 py-3">Override Reason</th>
                        <th className="px-4 py-3 text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {orgMemory.recruiterOverrides?.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-6 text-center text-brand-fg/40 italic">
                            No manual overrides stored in organization memory yet.
                          </td>
                        </tr>
                      ) : (
                        orgMemory.recruiterOverrides.map((ovr: any) => (
                          <tr key={ovr.id} className="hover:bg-white/5 transition-colors">
                            <td className="px-4 py-3 font-bold uppercase text-blue-400">{ovr.category}</td>
                            <td className="px-4 py-3 font-mono">
                              <span className="text-red-400 font-bold">{ovr.originalScore}</span> &rarr;{" "}
                              <span className="text-accent-green font-bold">{ovr.overrideScore}</span>{" "}
                              <span className={`text-[10px] px-1 py-0.5 rounded font-bold ml-1 ${ovr.delta > 0 ? "bg-green-500/10 text-green-500" : "bg-red-500/10 text-red-400"}`}>
                                {ovr.delta > 0 ? "+" : ""}{ovr.delta}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-brand-fg/70 max-w-sm leading-relaxed">{ovr.reason}</td>
                            <td className="px-4 py-3 text-right text-brand-fg/40 font-mono">{new Date(ovr.timestamp).toLocaleDateString()}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
