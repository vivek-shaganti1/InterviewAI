"use client";

import React, { useEffect, useState } from 'react';
import { Database, Shield, Server, HardDrive, CheckCircle2, AlertTriangle, XCircle, RefreshCw } from 'lucide-react';

export default function DatabaseDebugPanel() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchDiagnostics = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/system/database');
      const json = await res.json();
      setData(json);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchDiagnostics();
  }, []);

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white flex items-center justify-center">
        <RefreshCw className="animate-spin text-green-500" />
      </div>
    );
  }

  const isMocked = data.activeAdapter === 'MemoryAdapter';
  const hasDbUrl = data.databaseUrlMasked !== 'Not Set';
  const hasRealSupabase = !data.isSupabaseUrlPlaceholder;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black tracking-tight flex items-center gap-3">
              <Database className="text-accent-green" /> Database Diagnostics
            </h1>
            <p className="text-white/40 text-sm mt-1">Strict Runtime State Verification</p>
          </div>
          <button onClick={fetchDiagnostics} className="p-2 bg-white/5 rounded-lg hover:bg-white/10">
            <RefreshCw size={16} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Adapter Status */}
          <div className="p-6 bg-[#111] rounded-2xl border border-white/5">
            <div className="text-xs font-bold text-white/40 uppercase tracking-widest mb-4">Active Adapter</div>
            <div className="flex items-center gap-3">
              {isMocked ? <AlertTriangle className="text-yellow-500" /> : <CheckCircle2 className="text-green-500" />}
              <span className="text-xl font-bold">{data.activeAdapter}</span>
            </div>
            <p className="text-sm text-white/40 mt-2">
              {isMocked ? 'Warning: Using in-memory fallback. Data will not persist.' : 'Connected to real storage provider.'}
            </p>
          </div>

          {/* Database URL */}
          <div className="p-6 bg-[#111] rounded-2xl border border-white/5">
            <div className="text-xs font-bold text-white/40 uppercase tracking-widest mb-4">Database Connection</div>
            <div className="flex items-center gap-3">
              {data.postgresConnected ? <CheckCircle2 className="text-green-500" /> : <XCircle className="text-red-500" />}
              <span className="text-xl font-bold">{hasDbUrl ? 'URL Configured' : 'Missing URL'}</span>
            </div>
            <p className="text-sm font-mono text-white/40 mt-2 break-all bg-black p-2 rounded">
              {data.databaseUrlMasked}
            </p>
          </div>

          {/* Supabase Status */}
          <div className="p-6 bg-[#111] rounded-2xl border border-white/5">
            <div className="text-xs font-bold text-white/40 uppercase tracking-widest mb-4">Auth Environment</div>
            <div className="flex items-center gap-3">
              {hasRealSupabase ? <CheckCircle2 className="text-green-500" /> : <AlertTriangle className="text-yellow-500" />}
              <span className="text-xl font-bold">{hasRealSupabase ? 'Real Supabase' : 'Mock/Placeholder'}</span>
            </div>
            <p className="text-sm text-white/40 mt-2">
              Client State: {data.authStatus}
            </p>
          </div>

          {/* Schema Status */}
          <div className="p-6 bg-[#111] rounded-2xl border border-white/5">
            <div className="text-xs font-bold text-white/40 uppercase tracking-widest mb-4">Schema Health</div>
            <div className="flex items-center gap-3">
              {data.tables.length > 0 ? <CheckCircle2 className="text-green-500" /> : <XCircle className="text-red-500" />}
              <span className="text-xl font-bold">{data.tables.length} Tables Detected</span>
            </div>
          </div>
        </div>

        {/* Persistence Test Verification */}
        <div className="p-6 bg-[#111] rounded-2xl border border-white/5">
          <h2 className="text-lg font-bold mb-4">Persistence Test Protocol</h2>
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              {isMocked ? <XCircle size={16} className="text-red-500" /> : <CheckCircle2 size={16} className="text-green-500" />}
              <span>Organization Persistence</span>
            </div>
            <div className="flex items-center gap-2">
              {isMocked ? <XCircle size={16} className="text-red-500" /> : <CheckCircle2 size={16} className="text-green-500" />}
              <span>Interview Session Storage</span>
            </div>
            <div className="flex items-center gap-2">
              {hasRealSupabase ? <CheckCircle2 size={16} className="text-green-500" /> : <XCircle size={16} className="text-red-500" />}
              <span>Authentication State</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
