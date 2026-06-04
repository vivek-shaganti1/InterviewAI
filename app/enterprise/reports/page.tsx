"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { FileText, Download, Eye, ShieldAlert, Sparkles, AlertCircle } from "lucide-react";
import Link from "next/link";
import ReportPreviewModal from "@/components/reports/ReportPreviewModal";

const MOCK_REPORTS = [
  { id: "REP-25-5F18-A73B", candidate: "Nathanial Dough", role: "Software Engineer", score: 86, date: "May 18, 2025", status: "Ready" },
  { id: "REP-25-8A19-B42C", candidate: "Sarah Jenkins", role: "Backend Developer", score: 42, date: "May 19, 2025", status: "Flagged" },
  { id: "REP-25-9C20-D51E", candidate: "David Kim", role: "Fullstack Engineer", score: 72, date: "May 20, 2025", status: "Ready" },
];

export default function ReportsPage() {
  const [selectedReport, setSelectedReport] = useState<any>(null);
  const [isDemo, setIsDemo] = useState(true);

  useEffect(() => {
    // In a real app, verify via session/auth context
    setIsDemo(true);
  }, []);

  const reports = isDemo ? MOCK_REPORTS : [];
  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Executive Reports</h1>
          <p className="text-brand-fg/60 mt-1">AI-generated candidate intelligence dossiers</p>
        </div>
        
        <Link 
          href="/api/reports/generate"
          target="_blank"
          className="flex items-center gap-2 rounded-xl bg-accent-green px-5 py-2.5 text-sm font-bold text-black hover:bg-accent-emerald transition-colors shadow-[0_0_15px_rgba(0,255,135,0.3)]"
        >
          <Sparkles size={16} /> Generate Demo Report
        </Link>
      </header>

      {/* Info Banner */}
      <div className="glass-panel p-4 rounded-2xl border border-accent-green/20 bg-accent-green/5 flex items-start gap-3">
        <AlertCircle size={20} className="text-accent-green shrink-0 mt-0.5" />
        <div className="text-sm">
          <p className="font-semibold text-accent-green mb-1">LaTeX Compilation Engine Active</p>
          <p className="text-brand-fg/70">
            Reports are dynamically compiled into single-page PDF dossiers using XeLaTeX. The output includes responsive TikZ vector charts, telemetry data, and AI consensus recommendations.
          </p>
        </div>
      </div>

      <div className="glass-panel rounded-3xl border border-white/5 bg-brand-bg/40 overflow-hidden">
        <div className="p-6 border-b border-white/5 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent Reports</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/5 text-brand-fg/60">
              <tr>
                <th className="px-6 py-4 font-medium">Report ID</th>
                <th className="px-6 py-4 font-medium">Candidate</th>
                <th className="px-6 py-4 font-medium">Role</th>
                <th className="px-6 py-4 font-medium">AI Score</th>
                <th className="px-6 py-4 font-medium">Date</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {reports.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-brand-fg/30 font-bold">
                    No reports generated yet.
                  </td>
                </tr>
              )}
              {reports.map((report, idx) => (
                <motion.tr 
                  key={report.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="hover:bg-white/5 transition-colors group"
                >
                  <td className="px-6 py-4">
                    <span className="font-mono text-xs font-semibold bg-white/5 px-2 py-1 rounded-md text-brand-fg/80">
                      {report.id}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-medium">{report.candidate}</td>
                  <td className="px-6 py-4 text-brand-fg/60">{report.role}</td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-1">
                      <span className="font-bold">{report.score}/100</span>
                      {report.status === 'Flagged' && (
                        <span className="flex items-center gap-1 text-[10px] text-red-400 font-semibold uppercase tracking-wider">
                          <ShieldAlert size={10} /> Flagged
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-brand-fg/60">{report.date}</td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-50 group-hover:opacity-100 transition-opacity">
                      <Link 
                        href={`/dashboard/replay/${report.id}`}
                        className="p-2 text-brand-fg/40 hover:text-brand-fg hover:bg-white/10 rounded-lg transition-colors"
                        title="Replay Interview"
                      >
                        <Eye size={16} />
                      </Link>
                      <button 
                        onClick={() => setSelectedReport(report)}
                        className="p-2 text-brand-fg/40 hover:text-brand-fg hover:bg-white/10 rounded-lg transition-colors"
                        title="View PDF"
                      >
                        <FileText size={16} />
                      </button>
                      <button 
                        onClick={() => window.open(`/api/reports/generate?reportId=${report.id}&download=true`, '_blank')}
                        className="p-2 text-brand-fg/40 hover:text-accent-green hover:bg-accent-green/10 rounded-lg transition-colors" title="Download"
                      >
                        <Download size={16} />
                      </button>
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      
      <ReportPreviewModal 
        isOpen={!!selectedReport}
        onClose={() => setSelectedReport(null)}
        reportId={selectedReport?.id || null}
        candidateName={selectedReport?.candidate || ""}
      />
    </div>
  );
}
