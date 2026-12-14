"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, XCircle, RefreshCw, ShieldCheck, ShieldAlert } from "lucide-react";

type RecordCheck = {
  key: string;
  label: string;
  type: "TXT" | "MX";
  host: string;
  expected: string;
  found: string[];
  ok: boolean;
  required: boolean;
};

type DomainHealth = {
  domain: string;
  fromAddress: string;
  ready: boolean;
  checks: RecordCheck[];
  checkedAt: string;
};

/**
 * Shows whether the sending domain has the DNS records Resend needs. Until the
 * required ones pass, every email bounces ("Domain Rejected").
 */
export default function EmailDomainHealth() {
  const [data, setData] = useState<DomainHealth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/email-domain", { cache: "no-store" });
      const json = await res.json();
      if (json.success) setData(json.data);
      else setError(json.error || "Could not check the domain.");
    } catch {
      setError("Could not check the domain.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="glass-panel rounded-3xl border border-white/5 overflow-hidden">
      <div className="p-4 border-b border-white/5 bg-black/20 flex items-center justify-between gap-3">
        <div className="font-bold flex items-center gap-2">
          {data?.ready ? (
            <ShieldCheck size={18} className="text-accent-green" />
          ) : (
            <ShieldAlert size={18} className="text-red-400" />
          )}
          Sending domain {data ? <span className="font-mono text-brand-fg/70">{data.domain}</span> : null}
          {data && (
            <span
              className={`ml-2 text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${
                data.ready ? "bg-accent-green/10 text-accent-green" : "bg-red-500/10 text-red-400"
              }`}
            >
              {data.ready ? "DNS records found" : "DNS records missing: emails will bounce"}
            </span>
          )}
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="flex items-center gap-1.5 text-xs font-bold text-brand-fg/60 hover:text-brand-fg disabled:opacity-40"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Re-check
        </button>
      </div>

      {error && <div className="p-4 text-sm text-red-400">{error}</div>}

      {data && (
        <>
          <table className="w-full text-left text-sm">
            <thead className="bg-white/5 text-brand-fg/50 uppercase tracking-widest text-[10px]">
              <tr>
                <th className="p-3">Record</th>
                <th className="p-3">Type</th>
                <th className="p-3">Host (name)</th>
                <th className="p-3">Expected value</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.checks.map((c) => (
                <tr key={c.key} className="border-t border-white/5 align-top">
                  <td className="p-3">
                    {c.label}
                    {!c.required && <span className="ml-1 text-[10px] text-brand-fg/40">(optional)</span>}
                  </td>
                  <td className="p-3 font-mono text-xs">{c.type}</td>
                  <td className="p-3 font-mono text-xs break-all">{c.host}</td>
                  <td className="p-3 font-mono text-xs text-brand-fg/60 break-all">{c.expected}</td>
                  <td className="p-3">
                    {c.ok ? (
                      <span className="flex items-center gap-1 text-accent-green text-xs font-bold">
                        <CheckCircle2 size={14} /> Found
                      </span>
                    ) : (
                      <span className={`flex items-center gap-1 text-xs font-bold ${c.required ? "text-red-400" : "text-yellow-400"}`}>
                        <XCircle size={14} /> Missing
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.ready && (
            <p className="p-4 text-xs text-brand-fg/60 border-t border-white/5">
              All required DNS records are in place. This check reads public DNS only; it cannot see whether Resend has
              verified the domain. If invites still show &quot;Domain Rejected&quot;, open Resend → Domains and press Verify.
              Checked {new Date(data.checkedAt).toLocaleTimeString()}.
            </p>
          )}
          {!data.ready && (
            <p className="p-4 text-xs text-brand-fg/60 border-t border-white/5">
              Add the missing records in your DNS provider (Cloudflare: DNS → Records, proxy status &quot;DNS only&quot;),
              using the exact values shown for this domain in Resend → Domains, then press Verify in Resend. DNS changes
              usually appear here within a few minutes. Checked {new Date(data.checkedAt).toLocaleTimeString()}.
            </p>
          )}
        </>
      )}
    </div>
  );
}
