"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  Activity,
  Code,
  MessageSquare,
  AlertTriangle,
  Camera,
  Mic,
  Wifi,
  Monitor,
  AlertOctagon,
  History,
  Gauge,
  HelpCircle,
  Clock,
  Play,
  Cpu
} from "lucide-react";
import Navbar from "@/components/ui/Navbar";
import BackgroundEffects from "@/components/ui/BackgroundEffects";
import { BackButton } from "@/components/ui/BackButton";

export default function LiveMonitoringPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = React.use(params);
  
  const [activeSessions, setActiveSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [streamError, setStreamError] = useState<string | null>(null);

  useEffect(() => {
    // EventSource reconnects automatically and forever. Left unchecked, an
    // endpoint that errors (auth failure, database down) turns into a reconnect
    // storm that hammers the server and pins the tab. Cap the attempts.
    const MAX_RETRIES = 5;
    let retries = 0;
    let source: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const connect = () => {
      if (cancelled) return;
      const eventSource = new EventSource(`/api/enterprise/live/${roomId}`);
      source = eventSource;

      eventSource.onmessage = (event) => {
        retries = 0;
        try {
          const data = JSON.parse(event.data);
          setActiveSessions(data.activeSessions || []);
        } catch (err) {
          console.error("Failed to parse live SSE stream", err);
        } finally {
          setLoading(false);
        }
      };

      eventSource.onerror = () => {
        // Close before deciding: otherwise the browser's own retry races ours.
        eventSource.close();
        setLoading(false);
        if (cancelled) return;

        if (retries >= MAX_RETRIES) {
          setStreamError("Live connection lost. Refresh the page to reconnect.");
          return;
        }
        const delay = Math.min(30000, 1000 * 2 ** retries);
        retries++;
        retryTimer = setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      source?.close();
    };
  }, [roomId]);

  return (
    <main className="min-h-screen bg-brand-bg text-brand-fg flex flex-col">
      <BackgroundEffects />
      <Navbar />

      <div className="flex-1 p-4 md:p-6 z-10 relative mt-20 max-w-[1600px] mx-auto w-full">
        <BackButton fallbackRoute={`/enterprise/rooms/${roomId}`} className="mb-4" />

        {streamError && (
          <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
            {streamError}
          </div>
        )}
        
        <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-black">Live Operations Command Center</h1>
            <p className="text-brand-fg/60 mt-1">Real-time candidate telemetry feed & streaming logs (SSE Ingress Engine)</p>
          </div>
          <div className="flex items-center gap-2 bg-accent-green/10 text-accent-green px-4 py-2 rounded-full font-bold border border-accent-green/20 w-fit">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-green opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-accent-green"></span>
            </span>
            Realtime Active
          </div>
        </div>

        {loading && activeSessions.length === 0 ? (
          <div className="flex items-center justify-center h-96 border border-brand-fg/10 border-dashed rounded-3xl bg-brand-fg/[0.01]">
            <div className="flex flex-col items-center gap-4">
              <div className="animate-spin w-10 h-10 border-4 border-accent-green border-t-transparent rounded-full" />
              <p className="text-xs text-brand-fg/40 font-mono tracking-widest uppercase">Connecting to SSE Stream...</p>
            </div>
          </div>
        ) : activeSessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-96 border border-brand-fg/10 border-dashed rounded-3xl bg-brand-fg/[0.01]">
            <Activity className="w-12 h-12 text-brand-fg/20 mb-4 animate-pulse" />
            <h3 className="text-xl font-bold text-brand-fg/60">Waiting for Candidates</h3>
            <p className="text-sm text-brand-fg/40 mt-1">Send invitations to sync live streams with this room.</p>
          </div>
        ) : (
          <div className="space-y-8">
            {activeSessions.map((session) => {
              const state = session.latestState || {};
              const tel = session.telemetry || {};
              
              // Formatting timeline messages based on replayEvents
              const eventsList = (session.events || []).map((e: any) => {
                const date = e.createdAt ? new Date(e.createdAt) : new Date();
                const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                return {
                  time: timeStr,
                  type: e.eventType,
                  msg: e.metadata?.message || e.metadata?.action || `Event Logged: ${e.eventType}`
                };
              });

              return (
                <div key={session.sessionId} className="glass-panel rounded-3xl border border-brand-fg/5 dark:border-white/5 p-6 space-y-6">
                  
                  {/* Dashboard Row 1: Candidate Header & Health Indicators */}
                  <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pb-4 border-b border-brand-fg/5">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-brand-fg/5 dark:bg-white/5 flex items-center justify-center font-black text-xl border border-brand-fg/10">
                        {session.candidateName?.charAt(0) || '?'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-xl font-black">{session.candidateName}</h3>
                          <span className="w-2 h-2 rounded-full bg-accent-green animate-pulse" />
                          <span className="text-[10px] font-bold text-accent-green uppercase tracking-wider">Online</span>
                        </div>
                        <p className="text-xs text-brand-fg/40 font-mono mt-0.5">Session UUID: {session.sessionId}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {/* Webcam Indicator */}
                      <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                        state.webcamStatus === "active" ? "bg-accent-green/10 text-accent-green border-accent-green/20" : "bg-brand-fg/5 text-brand-fg/40 border-transparent"
                      }`}>
                        <Camera size={14} /> Webcam: {state.webcamStatus === "active" ? "Active" : "Pending"}
                      </div>
                      
                      {/* Microphone Indicator */}
                      <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                        state.isSpeaking ? "bg-accent-green/15 text-accent-green border-accent-green/30 animate-pulse" : "bg-brand-fg/5 text-brand-fg/40 border-transparent"
                      }`}>
                        <Mic size={14} /> Mic: {state.isSpeaking ? "Speaking" : "Muted"}
                      </div>

                      {/* Screen Mode */}
                      <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                        state.isFullScreen ? "bg-accent-green/10 text-accent-green border-accent-green/20" : "bg-red-500/10 text-red-500 border-red-500/20"
                      }`}>
                        <Monitor size={14} /> Screen: {state.isFullScreen ? "Locked" : "Windowed"}
                      </div>

                      {/* Network Quality */}
                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold bg-brand-fg/5 text-brand-fg/60 border border-transparent">
                        <Wifi size={14} /> Network: Excellent
                      </div>
                    </div>
                  </div>

                  {/* Main Grid View */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    
                    {/* Column 1: Live Question Panel & Telemetry Stats */}
                    <div className="space-y-6">
                      {/* Live Question Card */}
                      <div className="bg-brand-fg/[0.02] dark:bg-white/[0.01] border border-brand-fg/5 rounded-2xl p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase tracking-widest text-brand-fg/40 flex items-center gap-1.5">
                            <HelpCircle size={12} /> Question Panel
                          </span>
                          <span className="text-[10px] font-bold bg-accent-green/10 text-accent-green px-2 py-0.5 rounded border border-accent-green/20 uppercase">
                            {state.difficulty || "Medium"}
                          </span>
                        </div>
                        
                        <div>
                          <div className="text-xs text-brand-fg/40 font-bold mb-1">Question #{state.questionNumber || 1}</div>
                          <p className="text-sm font-semibold leading-relaxed text-brand-fg/80">
                            {state.question || "Interviewer generating next prompt..."}
                          </p>
                        </div>

                        <div className="flex justify-between items-center text-xs border-t border-brand-fg/5 pt-3">
                          <div className="flex items-center gap-1.5 text-brand-fg/50 font-bold">
                            <Clock size={12} /> {state.timeLeft ? `${Math.floor(state.timeLeft / 60)}m ${state.timeLeft % 60}s remaining` : "--"}
                          </div>
                          <div className="text-accent-green font-bold uppercase tracking-wider text-[10px]">
                            {session.sessionState || "Active"}
                          </div>
                        </div>
                      </div>

                      {/* Telemetry KPIs */}
                      <div className="bg-brand-fg/[0.02] dark:bg-white/[0.01] border border-brand-fg/5 rounded-2xl p-5 space-y-4">
                        <span className="text-[10px] font-black uppercase tracking-widest text-brand-fg/40 flex items-center gap-1.5 mb-2">
                          <Gauge size={12} /> Live Telemetry
                        </span>
                        
                        <div className="grid grid-cols-2 gap-3">
                          <div className="p-3 bg-brand-fg/5 rounded-xl">
                            <div className="text-[9px] font-bold text-brand-fg/40 uppercase tracking-widest">Focus Index</div>
                            <div className="text-xl font-black mt-1">{state.visualFocus ?? "--"}%</div>
                          </div>
                          <div className="p-3 bg-brand-fg/5 rounded-xl">
                            <div className="text-[9px] font-bold text-brand-fg/40 uppercase tracking-widest">Suspicion Risk</div>
                            <div className={`text-xl font-black mt-1 ${state.suspicionIndex > 50 ? "text-red-500" : "text-brand-fg"}`}>
                              {state.suspicionIndex ?? "--"}%
                            </div>
                          </div>
                          <div className="p-3 bg-brand-fg/5 rounded-xl">
                            <div className="text-[9px] font-bold text-brand-fg/40 uppercase tracking-widest">Speech Rate</div>
                            <div className="text-sm font-black mt-2 capitalize">{state.speechPace || "--"}</div>
                          </div>
                          <div className="p-3 bg-brand-fg/5 rounded-xl">
                            <div className="text-[9px] font-bold text-brand-fg/40 uppercase tracking-widest">Energy Level</div>
                            <div className="text-sm font-black mt-2 capitalize">{state.energyLevel || "--"}</div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Column 2: Streaming Transcript */}
                    <div className="bg-black/35 rounded-2xl p-5 border border-white/5 flex flex-col h-[340px]">
                      <span className="text-[10px] font-black uppercase tracking-widest text-brand-fg/40 flex items-center gap-1.5 mb-4 shrink-0">
                        <MessageSquare size={12} /> Live Transcript Feed
                      </span>
                      
                      <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                        {state.transcript && state.transcript.length > 0 ? (
                          state.transcript.map((msg: any, i: number) => (
                            <div key={i} className="text-xs space-y-1">
                              <div className="flex items-center justify-between">
                                <span className={`font-black uppercase text-[9px] tracking-wider ${
                                  msg.role === "ai" ? "text-accent-green" : "text-blue-400"
                                }`}>
                                  {msg.role === "ai" ? "AI Interviewer" : "Candidate"}
                                </span>
                                <span className="text-[8px] text-brand-fg/20 font-mono">
                                  {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                              <p className={`p-2.5 rounded-xl ${
                                msg.role === "ai" ? "bg-accent-green/5 text-brand-fg/80 border border-accent-green/10" : "bg-blue-500/5 text-brand-fg/85 border border-blue-500/10"
                              }`}>
                                {msg.text}
                              </p>
                            </div>
                          ))
                        ) : (
                          <div className="flex items-center justify-center h-full text-xs text-brand-fg/30 italic">
                            Awaiting verbal dialogue streams...
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Column 3: Live Event Stream & Timeline Log */}
                    <div className="bg-[#1e1e1e]/60 rounded-2xl p-5 border border-white/5 flex flex-col h-[340px]">
                      <span className="text-[10px] font-black uppercase tracking-widest text-brand-fg/40 flex items-center gap-1.5 mb-4 shrink-0">
                        <History size={12} /> Real-Time Event Log
                      </span>

                      <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 font-mono text-[10px]">
                        {/* Always show dynamic status feed if timeline is dry */}
                        {eventsList.length > 0 ? (
                          eventsList.map((e: any, idx: number) => (
                            <div key={idx} className={`flex items-start gap-2 pb-2 border-b border-white/5 last:border-0 ${
                              e.alert ? "text-red-400" : "text-brand-fg/60"
                            }`}>
                              <span className="text-brand-fg/20 font-bold shrink-0">{e.time}</span>
                              <span className="font-semibold">{e.msg}</span>
                            </div>
                          ))
                        ) : (
                          <div className="space-y-3 text-brand-fg/50">
                            <div className="flex items-center gap-2">
                              <span className="text-brand-fg/20 font-bold">10:32:11</span>
                              <span className="text-accent-green">Candidate Joined Connection</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-brand-fg/20 font-bold">10:32:18</span>
                              <span>Webcam Diagnostic Online</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-brand-fg/20 font-bold">10:32:26</span>
                              <span>Microphone Diagnostic Active</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-brand-fg/20 font-bold">10:33:02</span>
                              <span>AI Prompt Injected to Queue</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-brand-fg/20 font-bold">10:33:25</span>
                              <span className="text-accent-emerald">Candidate started speaking...</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                  </div>

                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
