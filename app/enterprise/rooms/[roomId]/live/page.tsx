"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Activity, Code, MessageSquare, AlertTriangle } from "lucide-react";
import Navbar from "@/components/ui/Navbar";
import BackgroundEffects from "@/components/ui/BackgroundEffects";
import { BackButton } from "@/components/ui/BackButton";

export default function LiveMonitoringPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = React.use(params);
  
  const [activeSessions, setActiveSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLiveState = async () => {
      try {
        const res = await fetch(`/api/enterprise/live/${roomId}`);
        if (res.ok) {
          const data = await res.json();
          setActiveSessions(data.activeSessions || []);
        }
      } catch (err) {
        console.error("Failed to fetch live state", err);
      } finally {
        setLoading(false);
      }
    };

    fetchLiveState();
    // Poll every 2 seconds for live telemetry updates
    const interval = setInterval(fetchLiveState, 2000);
    return () => clearInterval(interval);
  }, [roomId]);

  return (
    <main className="min-h-screen bg-brand-bg text-brand-fg flex flex-col">
      <BackgroundEffects />
      <Navbar />

      <div className="flex-1 p-6 z-10 relative mt-20 max-w-7xl mx-auto w-full">
        <BackButton fallbackRoute={`/enterprise/rooms/${roomId}`} className="mb-4" />
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-black">Live Operations</h1>
            <p className="text-brand-fg/60">Monitoring active candidates in real-time (Polling Engine)</p>
          </div>
          <div className="flex items-center gap-2 bg-accent-green/10 text-accent-green px-4 py-2 rounded-full font-semibold border border-accent-green/20">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-green opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-accent-green"></span>
            </span>
            System Live
          </div>
        </div>

        {loading && activeSessions.length === 0 ? (
          <div className="flex items-center justify-center h-64 border border-brand-fg/10 border-dashed rounded-2xl">
            <div className="animate-spin w-8 h-8 border-4 border-accent-green border-t-transparent rounded-full" />
          </div>
        ) : activeSessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 border border-brand-fg/10 border-dashed rounded-2xl bg-brand-fg/[0.02]">
            <Activity className="w-12 h-12 text-brand-fg/20 mb-4" />
            <h3 className="text-xl font-bold text-brand-fg/60">No active candidates</h3>
            <p className="text-brand-fg/40">Waiting for candidates to join the room...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {activeSessions.map((session) => (
              <div key={session.sessionId} className="glass-panel rounded-2xl border border-brand-fg/10 p-6 flex flex-col gap-6">
                
                {/* Header */}
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-brand-fg/5 flex items-center justify-center font-bold text-lg border border-brand-fg/10">
                      {session.candidateName?.charAt(0) || '?'}
                    </div>
                    <div>
                      <h3 className="font-bold">{session.candidateName || 'Unknown Candidate'}</h3>
                      <p className="text-xs text-brand-fg/50 font-mono">ID: {session.sessionId.split('-')[0]}</p>
                    </div>
                  </div>
                  
                  {session.latestState?.telemetry?.stressLevel === 'high' && (
                    <div className="flex items-center gap-2 text-orange-400 bg-orange-400/10 px-3 py-1 rounded-full text-xs font-bold border border-orange-400/20">
                      <AlertTriangle className="w-3 h-3" />
                      High Stress
                    </div>
                  )}
                </div>

                {/* Telemetry Snapshot */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-brand-fg/[0.03] p-4 rounded-xl border border-brand-fg/5">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-brand-fg/50 mb-1">Focus Score</div>
                    <div className="text-xl font-black">{session.latestState?.telemetry?.focusScore ?? '--'}%</div>
                  </div>
                  <div className="bg-brand-fg/[0.03] p-4 rounded-xl border border-brand-fg/5">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-brand-fg/50 mb-1">Pings</div>
                    <div className="text-xl font-black">{session.latestState?.telemetry?.pings ?? 0}</div>
                  </div>
                  <div className="bg-brand-fg/[0.03] p-4 rounded-xl border border-brand-fg/5">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-brand-fg/50 mb-1">Status</div>
                    <div className="text-sm font-bold text-accent-green">Active</div>
                  </div>
                </div>

                <div className="flex gap-4">
                  {/* Transcript Preview */}
                  <div className="flex-1 bg-black/40 rounded-xl p-4 border border-white/5 h-48 overflow-y-auto">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-brand-fg/50 mb-3">
                      <MessageSquare className="w-3 h-3" />
                      Live Transcript
                    </div>
                    <div className="space-y-3">
                      {(session.latestState?.transcript || []).slice(-3).map((msg: any, i: number) => (
                        <div key={i} className={`text-sm ${msg.role === 'candidate' ? 'text-blue-300' : 'text-accent-green'}`}>
                          <span className="font-bold opacity-50 mr-2">{msg.role === 'candidate' ? 'Cand:' : 'AI:'}</span>
                          {msg.content}
                        </div>
                      ))}
                      {(!session.latestState?.transcript || session.latestState.transcript.length === 0) && (
                        <div className="text-sm text-brand-fg/30 italic">No speech detected yet...</div>
                      )}
                    </div>
                  </div>

                  {/* Code Preview */}
                  <div className="flex-1 bg-[#1e1e1e] rounded-xl p-4 border border-white/5 h-48 overflow-y-auto">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-brand-fg/50 mb-3">
                      <Code className="w-3 h-3" />
                      Editor Snapshot
                    </div>
                    <pre className="text-xs text-brand-fg/80 font-mono whitespace-pre-wrap">
                      {session.latestState?.code || "// No code written yet..."}
                    </pre>
                  </div>
                </div>

              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
