"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Mail, CheckCircle2, AlertTriangle, Clock, Server, ArrowRight } from "lucide-react";
import { isFailedDelivery, isPendingDelivery, isSuccessfulDelivery } from "@/lib/email/delivery-status";
import EmailDomainHealth from "@/components/enterprise/EmailDomainHealth";

export default function EmailDiagnosticsDashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
          const res = await fetch('/api/admin/emails');
          const result = await res.json();
          if (result.success) setData(result.data);
      } catch (e) {
          console.error(e);
      } finally {
          setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <div className="p-12 text-brand-fg/50 font-mono animate-pulse">Loading Diagnostics...</div>;
  if (!data) return <div className="p-12 text-red-400 font-mono">Failed to load diagnostics.</div>;

  const delivered = data.logs.filter((l: any) => isSuccessfulDelivery(l.deliveryStatus)).length;
  const pending = data.logs.filter((l: any) => isPendingDelivery(l.deliveryStatus)).length;
  const failed = data.logs.filter((l: any) => isFailedDelivery(l.deliveryStatus)).length;

  return (
    <div className="space-y-8 max-w-5xl">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <h1 className="text-3xl font-black tracking-tight flex items-center gap-3">
          <Mail className="text-accent-green" size={28} /> Email Delivery Diagnostics
        </h1>
        <p className="mt-1 text-sm text-brand-fg/60">Live feed of all Resend transactional emails across the platform.</p>
      </motion.div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="glass-panel rounded-2xl p-6 border border-brand-fg/5">
            <div className="text-sm font-semibold text-brand-fg/50 mb-2 uppercase tracking-widest">Delivered</div>
            <div className="text-4xl font-black text-accent-green flex items-center gap-3">
                {delivered} <CheckCircle2 size={24} />
            </div>
        </div>
        <div className="glass-panel rounded-2xl p-6 border border-brand-fg/5">
            <div className="text-sm font-semibold text-brand-fg/50 mb-2 uppercase tracking-widest">Pending</div>
            <div className="text-4xl font-black text-yellow-400 flex items-center gap-3">
                {pending} <Clock size={24} />
            </div>
        </div>
        <div className="glass-panel rounded-2xl p-6 border border-brand-fg/5">
            <div className="text-sm font-semibold text-brand-fg/50 mb-2 uppercase tracking-widest">Failed</div>
            <div className="text-4xl font-black text-red-400 flex items-center gap-3">
                {failed} <AlertTriangle size={24} />
            </div>
        </div>
      </div>

      <EmailDomainHealth />

      <div className="glass-panel rounded-3xl border border-white/5 overflow-hidden mt-8">
          <div className="p-4 border-b border-white/5 bg-black/20 font-bold flex items-center gap-2">
              <Server size={18} className="text-brand-fg/50" /> Delivery Log
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-white/5 text-brand-fg/50 uppercase tracking-widest text-[10px]">
                <tr>
                    <th className="px-6 py-3 font-semibold">Timestamp</th>
                    <th className="px-6 py-3 font-semibold">Recipient</th>
                    <th className="px-6 py-3 font-semibold">Type</th>
                    <th className="px-6 py-3 font-semibold">Status</th>
                    <th className="px-6 py-3 font-semibold text-right">Provider ID</th>
                </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
                {data.logs.length === 0 ? (
                    <tr><td colSpan={5} className="p-6 text-center text-brand-fg/40 font-mono">No emails sent yet.</td></tr>
                ) : data.logs.map((log: any, i: number) => (
                    <tr key={i} className="hover:bg-white/5 transition-colors">
                        <td className="px-6 py-3 font-mono text-xs">{new Date(log.createdAt).toLocaleString()}</td>
                        <td className="px-6 py-3 font-semibold">{log.recipient}</td>
                        <td className="px-6 py-3">
                            <span className="bg-white/10 px-2 py-1 rounded text-[10px] uppercase tracking-widest font-bold">
                                {log.emailType}
                            </span>
                        </td>
                        <td className="px-6 py-3">
                            <span className={`font-bold text-xs uppercase tracking-widest ${
                                isSuccessfulDelivery(log.deliveryStatus) ? 'text-accent-green' :
                                isFailedDelivery(log.deliveryStatus) ? 'text-red-400' : 'text-yellow-400'
                            }`}>
                                {log.deliveryStatus}
                            </span>
                        </td>
                        <td className="px-6 py-3 text-right font-mono text-xs text-brand-fg/40 truncate max-w-[150px]">
                            {log.providerId || log.metadata?.error || 'N/A'}
                        </td>
                    </tr>
                ))}
            </tbody>
          </table>
      </div>
    </div>
  );
}
