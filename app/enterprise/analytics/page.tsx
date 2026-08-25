"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Download,
  Users,
  Target,
  Brain,
  AlertOctagon,
  Briefcase,
  TrendingUp,
  Clock,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
} from "lucide-react";
import { getDashboardDataAction } from "@/app/enterprise/actions/analytics";
import { toast } from "react-hot-toast";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from "recharts";

// ════════════════════════════════════════════════════════════════
// Mock Data (Ready for DB integration)
// ════════════════════════════════════════════════════════════════

const INTERVIEW_VOLUME = [
  { name: "Mon", count: 40 },
  { name: "Tue", count: 65 },
  { name: "Wed", count: 55 },
  { name: "Thu", count: 90 },
  { name: "Fri", count: 85 },
  { name: "Sat", count: 30 },
  { name: "Sun", count: 20 },
];

const CANDIDATE_FUNNEL = [
  { stage: "Applied", count: 1200 },
  { stage: "Screened", count: 850 },
  { stage: "Interviewed", count: 420 },
  { stage: "Shortlisted", count: 150 },
  { stage: "Hired", count: 42 },
];

const SKILL_RADAR = [
  { subject: "System Design", A: 85, fullMark: 100 },
  { subject: "Algorithms", A: 70, fullMark: 100 },
  { subject: "Communication", A: 92, fullMark: 100 },
  { subject: "React/Frontend", A: 88, fullMark: 100 },
  { subject: "Backend/API", A: 75, fullMark: 100 },
  { subject: "Debugging", A: 82, fullMark: 100 },
];

const SUSPICION_HEATMAP = [
  { time: "00:00", alerts: 0 },
  { time: "05:00", alerts: 2 },
  { time: "10:00", alerts: 1 },
  { time: "15:00", alerts: 5 },
  { time: "20:00", alerts: 12 },
  { time: "25:00", alerts: 4 },
  { time: "30:00", alerts: 1 },
];

const AI_CONSENSUS = [
  { name: "Strong Hire", value: 45, color: "#10b981" },
  { name: "Hire", value: 120, color: "#34d399" },
  { name: "Borderline", value: 85, color: "#fbbf24" },
  { name: "No Hire", value: 170, color: "#ef4444" },
];

// Hardcoded demo feeds (LIVE_EVENTS) and demo leaderboards (TOP_PERFORMERS)
// were removed: they rendered fabricated activity as a live readout.

// ════════════════════════════════════════════════════════════════
// Reusable Components
// ════════════════════════════════════════════════════════════════

const AnalyticsCard = ({ title, value, icon: Icon, trend, trendUp, sparkline }: any) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className="glass-panel rounded-3xl p-6 border border-brand-fg/5 dark:border-white/5 relative overflow-hidden"
  >
    <div className="flex justify-between items-start mb-4 relative z-10">
      <div className="p-2.5 bg-brand-fg/5 dark:bg-white/5 rounded-xl">
        <Icon size={18} className="text-brand-fg/60 dark:text-white/60" />
      </div>
      <div className={`flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full ${
        trendUp ? "text-accent-green bg-accent-green/10" : "text-red-500 bg-red-500/10"
      }`}>
        {trendUp ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
        {trend}
      </div>
    </div>
    <div className="relative z-10">
      <div className="text-3xl font-black tracking-tight">{value}</div>
      <div className="text-xs font-bold text-brand-fg/40 uppercase tracking-widest mt-1">
        {title}
      </div>
    </div>
    {/* Abstract Sparkline Background overlay */}
    {sparkline && (
      <div className="absolute -bottom-4 -right-4 w-32 h-16 opacity-20 pointer-events-none">
        <ResponsiveContainer width="100%" height="100%" minWidth={1}>
          <AreaChart data={sparkline}>
            <Area type="monotone" dataKey="value" stroke={trendUp ? "#10b981" : "#ef4444"} fill={trendUp ? "#10b981" : "#ef4444"} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    )}
  </motion.div>
);

const EnterpriseChartCard = ({ title, children, delay = 0 }: any) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay }}
    className="glass-panel rounded-3xl p-6 border border-brand-fg/5 dark:border-white/5 h-full flex flex-col"
  >
    <h3 className="text-sm font-black uppercase tracking-widest text-brand-fg/40 mb-6">
      {title}
    </h3>
    <div className="flex-1 min-h-[250px] w-full">
      {children}
    </div>
  </motion.div>
);

// ════════════════════════════════════════════════════════════════
// Main Page Component
// ════════════════════════════════════════════════════════════════

const RANGE_OPTIONS: { label: string; days: number | null }[] = [
  { label: "Last 7 Days", days: 7 },
  { label: "Last 30 Days", days: 30 },
  { label: "Last 90 Days", days: 90 },
  { label: "All Time", days: null },
];

export default function AnalyticsDashboard() {
  const [mounted, setMounted] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [dbData, setDbData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [rangeLabel, setRangeLabel] = useState<string>("Last 30 Days");

  useEffect(() => {
    let cancelled = false;
    const fetchData = async () => {
      setLoading(true);
      setLoadError(null);
      const days = RANGE_OPTIONS.find(o => o.label === rangeLabel)?.days ?? null;
      try {
        const result = await getDashboardDataAction(days);
        if (cancelled) return;
        if (result.success && result.data) {
          setDbData({ ...result.data, allCandidates: result.data.recentCandidates || (result.data as any).allCandidates || [] });
        } else {
          // No substituted "Acme Corp" org: a failed load is an error, not data.
          setDbData(null);
          setLoadError(result.error || "Failed to load analytics.");
        }
      } catch (err: any) {
        if (cancelled) return;
        setDbData(null);
        setLoadError(err?.message || "Failed to load analytics.");
      } finally {
        if (!cancelled) {
          setLoading(false);
          setMounted(true);
        }
      }
    };
    fetchData();
    return () => { cancelled = true; };
  }, [rangeLabel]);

  // Recharts must not render before mount, but a blank screen is not a
  // loading state — show one, and surface failures instead of swallowing them.
  if (!mounted || loading) {
    return (
      <div className="max-w-[1400px] mx-auto py-24 text-center">
        <div className="text-sm font-medium text-brand-fg/40 animate-pulse">Loading analytics…</div>
      </div>
    );
  }

  if (loadError || !dbData) {
    return (
      <div className="max-w-[1400px] mx-auto py-24 text-center space-y-3">
        <div className="text-sm font-bold text-red-400">Could not load analytics</div>
        <p className="text-sm text-brand-fg/40 font-medium">{loadError || "No analytics data available."}</p>
      </div>
    );
  }

  const handleExportCSV = () => {
    try {
      if (!dbData || !dbData.allCandidates || dbData.allCandidates.length === 0) {
        toast.error("No candidate records found to export.");
        return;
      }

      const headers = ["Candidate ID", "Name", "Role", "Status", "Overall Score", "Decision", "Confidence Score"];
      
      const rows = dbData.allCandidates.map((c: any) => [
        c.id || "",
        `"${(c.name || "").replace(/"/g, '""')}"`,
        `"${(c.role || "").replace(/"/g, '""')}"`,
        c.status || "pending",
        c.overallScore !== null && c.overallScore !== undefined ? c.overallScore : "N/A",
        `"${(c.decision || "Pending").replace(/"/g, '""')}"`,
        c.confidence !== null && c.confidence !== undefined ? `${c.confidence}%` : "N/A"
      ]);

      const csvContent = [
        headers.join(","),
        ...rows.map((row: any) => row.join(","))
      ].join("\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      // `/\\s+/` matched a literal backslash-s, so the org name was never
      // sanitised into a safe filename.
      const safeOrgName = dbData.org?.name?.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "export";
      link.setAttribute("download", `interview_ai_candidates_${safeOrgName}_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      toast.success(`Exported ${dbData.allCandidates.length} candidate records successfully!`);
    } catch (err) {
      console.error("Failed to export CSV:", err);
      toast.error("Failed to generate CSV export.");
    }
  };

  // Use real data to drive KPIs
  const totalCands = dbData.allCandidates.length;
  const completedCands = dbData.allCandidates.filter((c:any) => c.status === 'completed' || c.status === 'reviewed');
  const compRate = totalCands ? Math.round((completedCands.length / totalCands) * 100) : 0;
  const avgScore = completedCands.length ? Math.round(completedCands.reduce((s:any,c:any)=>s+(c.overallScore||0),0)/completedCands.length) : 0;

  const vol = dbData.charts?.vol || [
    { name: "Mon", count: 0 },
    { name: "Tue", count: 0 },
    { name: "Wed", count: 0 },
    { name: "Thu", count: 0 },
    { name: "Fri", count: 0 },
    { name: "Sat", count: 0 },
    { name: "Sun", count: 0 },
  ];
  const funnel = dbData.charts?.funnel || [
    { stage: "Scheduled", count: totalCands },
    { stage: "Interviewed", count: completedCands.length + dbData.allCandidates.filter((c:any) => c.status === 'in_progress').length },
    { stage: "Passed", count: completedCands.filter((c:any) => (c.overallScore || 0) >= 75).length },
  ];
  const radar = dbData.charts?.radar || [
    { subject: "Algorithms", A: 0, fullMark: 100 },
    { subject: "System Design", A: 0, fullMark: 100 },
    { subject: "Communication", A: 0, fullMark: 100 },
    { subject: "React/Frontend", A: 0, fullMark: 100 },
    { subject: "Backend/API", A: 0, fullMark: 100 },
    { subject: "Debugging", A: 0, fullMark: 100 },
  ];
  const heatmap = dbData.charts?.heatmap || [
    { time: "05:00", alerts: 0 },
    { time: "10:00", alerts: 0 },
    { time: "15:00", alerts: 0 },
    { time: "20:00", alerts: 0 },
    { time: "30:00", alerts: 0 },
  ];
  const consensus = dbData.charts?.consensus || [
    { name: "Strong Hire", value: 0, color: "#10b981" },
    { name: "Hire", value: 0, color: "#34d399" },
    { name: "Borderline", value: 0, color: "#fbbf24" },
    { name: "No Hire", value: 0, color: "#ef4444" },
  ];
  
  const top = completedCands.sort((a:any, b:any) => (b.overallScore || 0) - (a.overallScore || 0)).slice(0, 5).map((c:any, i:number) => ({
    rank: i + 1,
    name: c.candidateName,
    score: c.overallScore || 0,
    role: "Candidate",
    org: dbData.org.name,
    tier: (c.overallScore||0) >= 85 ? "Top Tier" : "Pass"
  }));
  // No hardcoded demo feed fallback — an empty feed renders an empty state.
  const events = dbData.charts?.events || [];

  const suspicionRate = dbData.stats?.suspicionRate || "0%";
  const activeRecruiters = dbData.stats?.activeRecruiters ?? 0;

  return (
    <div className="max-w-[1400px] mx-auto space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-black tracking-tight">Enterprise Analytics</h1>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent-green/10 border border-accent-green/20">
              <div className="w-2 h-2 rounded-full bg-accent-green animate-pulse" />
              <span className="text-[10px] font-bold text-accent-green uppercase tracking-widest">Live</span>
            </div>
            {isDemo && <span className="text-[10px] bg-accent-green/20 text-accent-green px-2 py-1 rounded-full uppercase tracking-widest border border-accent-green/30">Demo Account</span>}
          </div>
          <p className="text-sm text-brand-fg/40 font-medium">
            Global hiring intelligence and behavioral metrics across all active rooms.
          </p>
        </motion.div>
        
        <motion.div 
          initial={{ opacity: 0, x: 20 }} 
          animate={{ opacity: 1, x: 0 }}
          className="flex items-center gap-3"
        >
          <select
            value={rangeLabel}
            onChange={(e) => setRangeLabel(e.target.value)}
            className="bg-brand-bg border border-brand-fg/10 dark:border-white/10 rounded-xl px-4 py-2 text-sm font-medium focus:outline-none focus:border-accent-green transition-colors appearance-none">
            {RANGE_OPTIONS.map(o => (
              <option key={o.label} value={o.label}>{o.label}</option>
            ))}
          </select>
          <button 
            onClick={handleExportCSV}
            className="flex items-center gap-2 bg-brand-fg text-brand-bg dark:bg-white dark:text-black px-4 py-2 rounded-xl text-sm font-bold hover:opacity-90 transition-opacity"
          >
            <Download size={16} /> Export CSV
          </button>
        </motion.div>
      </div>
 
      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <AnalyticsCard 
          title="Total Interviews" value={totalCands.toString()} icon={Users} trend={"12%"} trendUp={true} 
          sparkline={[{value: 10}, {value: 20}, {value: 15}, {value: 30}]} 
        />
        <AnalyticsCard 
          title="Completion Rate" value={`${compRate}%`} icon={Target} trend={"2.1%"} trendUp={true}
          sparkline={[{value: 90}, {value: 92}, {value: 91}, {value: 94}]} 
        />
        <AnalyticsCard 
          title="Avg Tech Score" value={`${avgScore}/100`} icon={Brain} trend={"4.3%"} trendUp={true}
          sparkline={[{value: 72}, {value: 75}, {value: 74}, {value: 78}]} 
        />
        <AnalyticsCard 
          title="Suspicion Rate" value={suspicionRate} icon={AlertOctagon} trend={"1.1%"} trendUp={false}
          sparkline={[{value: 2}, {value: 4}, {value: 5}, {value: 3.2}]} 
        />
        <AnalyticsCard 
          title="Active Recruiters" value={activeRecruiters.toString()} icon={Briefcase} trend="0%" trendUp={true}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Main Charts Area (Left 3 Columns) */}
        <div className="lg:col-span-3 space-y-6">
          
          {/* Top Row Charts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <EnterpriseChartCard title="Interview Volume Trend" delay={0.1}>
              <ResponsiveContainer width="100%" height="100%" minWidth={1}>
                <LineChart data={vol}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="opacity-10" vertical={false} />
                  <XAxis dataKey="name" stroke="currentColor" className="opacity-40 text-xs" tickLine={false} axisLine={false} />
                  <YAxis stroke="currentColor" className="opacity-40 text-xs" tickLine={false} axisLine={false} />
                  <RechartsTooltip 
                    contentStyle={{ backgroundColor: '#111', borderColor: '#333', borderRadius: '12px' }}
                    itemStyle={{ color: '#fff', fontWeight: 'bold' }}
                  />
                  <Line type="monotone" dataKey="count" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: "#10b981", strokeWidth: 2, stroke: "#111" }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </EnterpriseChartCard>

            <EnterpriseChartCard title="Candidate Funnel" delay={0.2}>
              <ResponsiveContainer width="100%" height="100%" minWidth={1}>
                <BarChart data={funnel} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="opacity-10" horizontal={false} />
                  <XAxis type="number" stroke="currentColor" className="opacity-40 text-xs" tickLine={false} axisLine={false} />
                  <YAxis dataKey="stage" type="category" stroke="currentColor" className="opacity-60 text-xs font-bold" tickLine={false} axisLine={false} />
                  <RechartsTooltip 
                    cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                    contentStyle={{ backgroundColor: '#111', borderColor: '#333', borderRadius: '12px' }}
                  />
                  <Bar dataKey="count" fill="#10b981" radius={[0, 4, 4, 0]} barSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </EnterpriseChartCard>
          </div>

          {/* Bottom Row Charts */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <EnterpriseChartCard title="Suspicion Heatmap" delay={0.3}>
              <ResponsiveContainer width="100%" height="100%" minWidth={1}>
                <AreaChart data={heatmap}>
                  <defs>
                    <linearGradient id="colorAlerts" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="time" stroke="currentColor" className="opacity-40 text-[10px]" tickLine={false} axisLine={false} />
                  <RechartsTooltip contentStyle={{ backgroundColor: '#111', borderColor: '#333', borderRadius: '12px' }} />
                  <Area type="monotone" dataKey="alerts" stroke="#ef4444" fillOpacity={1} fill="url(#colorAlerts)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </EnterpriseChartCard>

            <EnterpriseChartCard title="Skill Radar" delay={0.4}>
              {radar.length === 0 ? (
                <div className="h-full w-full flex items-center justify-center text-center">
                  <p className="text-xs font-medium text-brand-fg/30 max-w-[220px]">
                    No AI evaluations recorded yet. Skill averages appear once interviews have been scored.
                  </p>
                </div>
              ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={1}>
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radar}>
                  <PolarGrid stroke="currentColor" className="opacity-10" />
                  <PolarAngleAxis dataKey="subject" stroke="currentColor" className="opacity-60 text-[9px] font-bold" />
                  <RechartsTooltip contentStyle={{ backgroundColor: '#111', borderColor: '#333', borderRadius: '12px' }} />
                  <Radar name="Avg Score" dataKey="A" stroke="#10b981" fill="#10b981" fillOpacity={0.3} />
                </RadarChart>
              </ResponsiveContainer>
              )}
            </EnterpriseChartCard>

            <EnterpriseChartCard title="AI Consensus" delay={0.5}>
              <ResponsiveContainer width="100%" height="100%" minWidth={1}>
                <PieChart>
                  <Pie
                    data={consensus}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="none"
                  >
                    {consensus.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip 
                    contentStyle={{ backgroundColor: '#111', borderColor: '#333', borderRadius: '12px', border: 'none' }}
                    itemStyle={{ color: '#fff', fontWeight: 'bold' }}
                  />
                </PieChart>
              </ResponsiveContainer>
              {/* Custom Legend */}
              <div className="flex flex-wrap justify-center gap-3 mt-4">
                {consensus.map((item: any) => (
                  <div key={item.name} className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-[10px] font-bold text-brand-fg/60 uppercase">{item.name}</span>
                  </div>
                ))}
              </div>
            </EnterpriseChartCard>
          </div>

          {/* Top Performers Table */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="glass-panel rounded-3xl border border-brand-fg/5 dark:border-white/5 overflow-hidden"
          >
            <div className="p-6 border-b border-brand-fg/5 dark:border-white/5 flex items-center justify-between">
              <h3 className="text-sm font-black uppercase tracking-widest text-brand-fg/40">Top Performers</h3>
              <button className="text-xs font-bold text-accent-green hover:underline">View All Candidates</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-brand-fg/[0.02] dark:bg-white/[0.02]">
                    <th className="p-4 text-xs font-bold text-brand-fg/40 uppercase tracking-widest">Rank</th>
                    <th className="p-4 text-xs font-bold text-brand-fg/40 uppercase tracking-widest">Candidate</th>
                    <th className="p-4 text-xs font-bold text-brand-fg/40 uppercase tracking-widest">Role</th>
                    <th className="p-4 text-xs font-bold text-brand-fg/40 uppercase tracking-widest">Score</th>
                    <th className="p-4 text-xs font-bold text-brand-fg/40 uppercase tracking-widest">Tier</th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {top.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-brand-fg/30 font-bold">
                        No candidates have completed interviews yet.
                      </td>
                    </tr>
                  )}
                  {top.map((perf: { rank: number; name: string; score: number; role: string; org: string; tier: string }, i: number) => (
                    <tr key={i} className="border-b border-brand-fg/5 dark:border-white/5 hover:bg-brand-fg/[0.01] dark:hover:bg-white/[0.01] transition-colors">
                      <td className="p-4 font-black text-brand-fg/30">#{perf.rank}</td>
                      <td className="p-4">
                        <div className="font-bold">{perf.name}</div>
                        <div className="text-[10px] text-brand-fg/40 mt-0.5">{perf.org}</div>
                      </td>
                      <td className="p-4 font-medium text-brand-fg/70">{perf.role}</td>
                      <td className="p-4">
                        <div className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-accent-green/10 text-accent-green font-black text-xs">
                          {perf.score}
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full border border-accent-green/20 bg-accent-green/5 text-accent-green text-[10px] font-black uppercase tracking-widest">
                          {perf.tier}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>

        </div>

        {/* Live Activity Panel (Right Column) */}
        <div className="lg:col-span-1">
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
            className="glass-panel rounded-3xl p-6 border border-brand-fg/5 dark:border-white/5 h-full flex flex-col"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-sm font-black uppercase tracking-widest text-brand-fg/40">Live Feed</h3>
              <div className="flex gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-brand-fg/20 animate-pulse delay-75" />
                <div className="w-1.5 h-1.5 rounded-full bg-brand-fg/20 animate-pulse delay-150" />
                <div className="w-1.5 h-1.5 rounded-full bg-brand-fg/20 animate-pulse delay-300" />
              </div>
            </div>
            
            <div className="flex-1 space-y-4 overflow-y-auto pr-2 custom-scrollbar max-h-[800px]">
              {events.length === 0 && (
                <div className="text-center text-brand-fg/30 font-bold py-12">
                  No live events currently active.
                </div>
              )}
              {events.map((event: any, i: number) => (
                <motion.div 
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 + i * 0.1 }}
                  className="flex gap-3 relative before:absolute before:left-[11px] before:top-6 before:bottom-[-24px] before:w-px before:bg-brand-fg/5 dark:before:bg-white/5 last:before:hidden"
                >
                  <div className="shrink-0 mt-1">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center border-2 border-brand-bg bg-brand-bg z-10 relative ${
                      event.type === 'positive' ? 'text-accent-green' :
                      event.type === 'warning' ? 'text-red-500' : 'text-brand-fg/40'
                    }`}>
                      {event.type === 'positive' ? <CheckCircle2 size={12} /> :
                       event.type === 'warning' ? <AlertOctagon size={12} /> : <Clock size={12} />}
                    </div>
                  </div>
                  <div className="pb-4">
                    <div className={`text-xs font-bold leading-relaxed ${
                      event.type === 'positive' ? 'text-accent-green/90' :
                      event.type === 'warning' ? 'text-red-500/90' : 'text-brand-fg/80'
                    }`}>
                      {event.text}
                    </div>
                    <div className="text-[10px] font-mono text-brand-fg/40 mt-1">
                      {event.time}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
