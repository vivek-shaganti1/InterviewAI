"use client";

import { motion } from "framer-motion";
import { Plus, Users, Clock, Copy, CheckCircle2, Video, Code, Shield } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export function RoomsClient({ rooms, orgName }: { rooms: any[]; orgName?: string | null }) {
    const [copiedId, setCopiedId] = useState<string | null>(null);

    const handleCopy = (code: string, id: string) => {
        navigator.clipboard.writeText(`${window.location.origin}/join/${code}`);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            {/* Header */}
            <div className="flex justify-between items-end border-b border-brand-fg/10 pb-6">
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <span className="px-2 py-1 bg-brand-fg/5 rounded text-xs font-bold uppercase tracking-wider text-brand-fg/50 border border-brand-fg/10">{orgName || "Organization"}</span>
                        <span className="text-brand-fg/30 text-sm">•</span>
                        <span className="text-brand-fg/50 text-sm font-medium">Recruiting Team</span>
                    </div>
                    <h1 className="text-4xl font-black tracking-tight text-brand-fg flex items-center gap-3 mb-2">
                        Interview Rooms
                    </h1>
                    <p className="text-brand-fg/60 font-medium">Manage orchestrated interview environments and invite candidates.</p>
                </div>
                <Link 
                    href="/enterprise/rooms/create"
                    className="px-6 py-3 bg-accent-green text-black font-bold rounded-xl hover:bg-accent-emerald transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(34,197,94,0.2)] hover:shadow-[0_0_30px_rgba(34,197,94,0.4)]"
                >
                    <Plus size={20} />
                    Create New Room
                </Link>
            </div>

            {/* Rooms Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {rooms.length === 0 && (
                    <div className="col-span-3 text-center py-12 text-brand-fg/50">
                        No rooms created yet. Click "Create New Room" to get started.
                    </div>
                )}
                {rooms.map((room, i) => (
                    <motion.div 
                        key={room.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.03, duration: 0.2 }}
                        className={`glass-panel p-6 rounded-3xl border transition-all hover:-translate-y-1 hover:shadow-2xl ${
                            room.status === 'active' 
                                ? 'border-accent-green/20 hover:border-accent-green/40 shadow-[0_0_15px_rgba(34,197,94,0.05)] hover:shadow-[0_0_30px_rgba(34,197,94,0.1)]' 
                                : 'border-brand-fg/10 opacity-70'
                        }`}
                    >
                        <div className="flex justify-between items-start mb-4">
                            <div className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                                room.status === 'active' 
                                    ? 'bg-accent-green/10 text-accent-green border border-accent-green/20'
                                    : 'bg-brand-fg/5 text-brand-fg/50 border border-brand-fg/10'
                            }`}>
                                {room.status}
                            </div>
                            <div className="flex gap-2">
                                {room.roomConfig?.webcamRequired && <div className="p-1.5 bg-brand-fg/5 rounded-lg border border-brand-fg/10" title="Webcam Required"><Video size={14} className="text-brand-fg/50" /></div>}
                                {room.roomConfig?.enableCodingRound && <div className="p-1.5 bg-brand-fg/5 rounded-lg border border-brand-fg/10" title="Coding Engine Enabled"><Code size={14} className="text-brand-fg/50" /></div>}
                                <div className="p-1.5 bg-brand-fg/5 rounded-lg border border-brand-fg/10" title="AI Integrity"><Shield size={14} className="text-brand-fg/50" /></div>
                            </div>
                        </div>

                        <h3 className="text-xl font-black mb-1 truncate" title={room.name}>{room.name}</h3>
                        <p className="text-xs text-brand-fg/50 font-medium flex items-center gap-1 mb-4">
                            Created by <span className="text-brand-fg font-bold">{room.creatorName || 'Recruiter'}</span>
                        </p>
                        
                        <div className="flex items-center justify-between mt-2 bg-brand-bg/80 p-3 rounded-2xl border border-brand-fg/10">
                            <code className="text-accent-green font-mono text-sm font-bold">{room.roomCode}</code>
                            <button 
                                onClick={() => handleCopy(room.roomCode, room.id)}
                                className="p-2 hover:bg-brand-fg/10 rounded-xl transition-colors text-brand-fg/60 hover:text-brand-fg"
                                title="Copy Join Link"
                            >
                                {copiedId === room.id ? <CheckCircle2 size={16} className="text-accent-green" /> : <Copy size={16} />}
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-4 mt-6">
                            <div className="space-y-1">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-brand-fg/50 flex items-center gap-1"><Users size={12}/> Candidates</div>
                                <div className="font-black text-lg">{room.candidateCount || 0} <span className="text-brand-fg/40 font-medium text-sm">/ {room.maxCandidates}</span></div>
                            </div>
                            <div className="space-y-1">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-brand-fg/50 flex items-center gap-1"><Clock size={12}/> Expires</div>
                                <div className="font-black text-lg text-brand-fg/80">{room.expiresAt ? (() => {
                                    const diff = new Date(room.expiresAt).getTime() - Date.now();
                                    if (diff < 0) return 'expired';
                                    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
                                    return days === 1 ? 'in 1 day' : `in ${days} days`;
                                })() : 'Never'}</div>
                            </div>
                        </div>

                        <div className="mt-6 pt-6 border-t border-brand-fg/10 flex gap-3">
                            <Link href={`/enterprise/rooms/${room.id}`} className="flex-1 text-center py-2.5 bg-brand-fg/5 hover:bg-brand-fg/10 rounded-xl text-sm font-bold transition-colors">
                                Manage
                            </Link>
                            <Link href={`/enterprise/rooms/${room.id}/live`} className="flex-1 text-center py-2.5 bg-accent-green/10 hover:bg-accent-green/20 text-accent-green border border-accent-green/20 rounded-xl text-sm font-bold transition-colors">
                                Live Monitor
                            </Link>
                            <button 
                                onClick={async () => {
                                    if (confirm('Are you sure you want to delete this room? This cannot be undone.')) {
                                        const { deleteRoomAction } = await import('./actions');
                                        await deleteRoomAction(room.id);
                                    }
                                }}
                                className="px-3 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 rounded-xl transition-colors"
                                title="Delete Room"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>
                            </button>
                        </div>
                    </motion.div>
                ))}
            </div>
        </div>
    );
}
