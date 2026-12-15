"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { FileText, Download, Eye, ShieldAlert, Sparkles, AlertCircle } from "lucide-react";
import Link from "next/link";
import ReportPreviewModal from "@/components/reports/ReportPreviewModal";
import { getReportsAction } from "@/app/enterprise/actions/analytics";

export default function ReportsPage() {
  const [selectedReport, setSelectedReport] = useState<any>(null);
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    async function loadReports() {
      try {
        const res = await getReportsAction();
        if (res.success && res.data) {
          setReports(res.data);
        } else {
          // A failed load previously fell through to "No reports generated yet",
          // which reads as "you have none" rather than "we could not fetch them".
          setLoadError(res.error || "Failed to load reports.");
        }
      } catch (err: any) {
        console.error("Failed to load reports:", err);
        setLoadError(err?.message || "Failed to load reports.");
      } finally {
        setLoading(false);
      }
    }
    loadReports();
  }, []);

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Executive Reports</h1>
          <p className="text-brand-fg/60 mt-1">AI-generated candidate intelligence dossiers</p>
        </div>
      </header>

      {/* Info Banner */}
      <div className="glass-panel p-4 rounded-2xl border border-accent-green/20 bg-accent-green/5 flex items-start gap-3">
        <AlertCircle size={20} className="text-accent-green shrink-0 mt-0.5" />
        <div className="text-sm">
          <p className="font-semibold text-accent-green mb-1">Generated on our own servers</p>
          <p className="text-brand-fg/70">
            Each PDF contains the charts, proctoring data and AI recommendation for one interview. Report data is not sent to an outside service to make the PDF. Anything that was not recorded is shown as &quot;Not measured&quot;.
          </p>
        </div>
      </div>

      <div className="glass-panel rounded-3xl border border-white/5 bg-brand-bg/40 overflow-hidden">
        <div className="p-6 border-b border-white/5 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent Reports</h2>
        </div>
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-12 text-center text-brand-fg/40 font-bold text-sm">
              Loading reports...
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-white/5 text-brand-fg/60">
                <tr>
                  <th className="px-6 py-4 font-medium">Report ID</th>
                  <th className="px-6 py-4 font-medium">Candidate</th>
                  <th className="px-6 py-4 font-medium">Role</th>
                  <th className="px-6 py-4 font-medium">AI Score</th>
                  <th className="px-6 py-4 font-medium">Confidence</th>
                  <th className="px-6 py-4 font-medium">Date</th>
                  <th className="px-6 py-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {loadError ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-red-400 font-bold">
                      {loadError}
                    </td>
                  </tr>
                ) : reports.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-brand-fg/30 font-bold">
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
                        {report.id.substring(0, 8)}...
                      </span>
                    </td>
                    <td className="px-6 py-4 font-medium">{report.candidate}</td>
                    <td className="px-6 py-4 text-brand-fg/60">{report.role}</td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1">
                        {/* The session's real overall score — not the decision's
                            confidence, which is a separate axis. */}
                        <span className="font-bold">{report.score === null || report.score === undefined ? "—" : `${report.score}/100`}</span>
                        {report.score !== null && report.score !== undefined && report.score < 50 && (
                          <span className="flex items-center gap-1 text-[10px] text-red-400 font-semibold uppercase tracking-wider">
                            <ShieldAlert size={10} /> Flagged
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-brand-fg/60">
                      {report.confidence === null || report.confidence === undefined ? "—" : `${report.confidence}%`}
                    </td>
                    <td className="px-6 py-4 text-brand-fg/50">{report.date}</td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => setSelectedReport(report)}
                          className="p-2 hover:bg-white/10 rounded-lg text-brand-fg/60 hover:text-brand-fg transition-colors"
                        >
                          <Eye size={16} />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {selectedReport && (
        <ReportPreviewModal 
          isOpen={!!selectedReport}
          reportId={selectedReport.id} 
          candidateName={selectedReport.candidate}
          onClose={() => setSelectedReport(null)} 
        />
      )}
    </div>
  );
}
