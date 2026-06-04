"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  Users,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Star,
  Activity,
  ArrowRight,
  ShieldAlert
} from "lucide-react";
import { getDashboardDataAction } from "@/app/enterprise/actions/analytics";

export default function EnterpriseDashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const result = await getDashboardDataAction();
      if (result.success && result.data) {
          setData(result.data);
      }
      setLoading(false);
    };
    fetchData();
  }, []);

  if (loading) return <div className="p-12 text-brand-fg/50 animate-pulse font-mono">Loading Enterprise Data...</div>;

  if (!data) {
    return <div className="p-12 text-red-400 font-mono">Error connecting to Unified Database.</div>;
  }

  const { org, stats, recentCandidates } = data;

  const STATS = [
    { label: "Active Interviews", value: stats.activeInterviews, icon: Activity, color: "text-blue-400" },
    { label: "Completed Interviews", value: stats.completedInterviews, icon: CheckCircle2, color: "text-accent-green" },
    { label: "Strong Hires", value: stats.strongHires, icon: Star, color: "text-accent-emerald" },
    { label: "Borderline", value: stats.borderline, icon: AlertTriangle, color: "text-yellow-400" },
    { label: "Suspicious Activity", value: stats.suspiciousCandidates, icon: ShieldAlert, color: "text-red-400" },
    { label: "Reports Generated", value: stats.reportsGenerated, icon: FileText, color: "text-purple-400" },
  ];

  return (
    <div className="space-y-8 max-w-6xl">
      {/* Welcome Header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <h1 className="text-3xl font-black tracking-tight">
          Recruiter Command Center
        </h1>
        <p className="mt-1 text-sm text-brand-fg/60 font-semibold">
          {org?.name || 'Your Organization'} &bull; Single Source of Truth
        </p>
      </motion.div>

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

      {/* Candidates Table */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }} 
        animate={{ opacity: 1, y: 0 }} 
        transition={{ delay: 0.3 }}
        className="glass-panel rounded-3xl border border-white/5 overflow-hidden"
      >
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
                <th className="px-6 py-4 font-bold uppercase tracking-wider text-xs">Status</th>
                <th className="px-6 py-4 font-bold uppercase tracking-wider text-xs">Decision</th>
                <th className="px-6 py-4 font-bold uppercase tracking-wider text-xs text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {recentCandidates.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-brand-fg/40 font-bold">
                    No candidates found in database.
                  </td>
                </tr>
              ) : (
                recentCandidates.map((c: any, idx: number) => (
                  <tr key={c.id} className="hover:bg-white/5 transition-colors">
                    <td className="px-6 py-4 font-bold text-base">{c.name}</td>
                    <td className="px-6 py-4 text-brand-fg/70">{c.role}</td>
                    <td className="px-6 py-4">
                      <span className="bg-white/10 px-2 py-1 rounded text-xs uppercase tracking-widest font-semibold">{c.status}</span>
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
      </motion.div>
    </div>
  );
}
