"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Send, Mail, User, ShieldCheck, Building, Clock, Plus, X, Copy, ExternalLink, Sparkles, Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { getRoomsAction } from "@/app/enterprise/actions/rooms";
import { createRoomAction } from "@/app/enterprise/rooms/create/actions";

export default function InviteCandidatePage() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    
    // State
    const [rooms, setRooms] = useState<any[]>([]);
    const [selectedRoomId, setSelectedRoomId] = useState("");
    const [candidateName, setCandidateName] = useState("");
    const [candidateEmail, setCandidateEmail] = useState("");
    const [error, setError] = useState("");
    const [roomsLoaded, setRoomsLoaded] = useState(false);

    // Success State
    const [successData, setSuccessData] = useState<{
        inviteUrl: string;
        candidateName: string;
        candidateEmail: string;
        roomName: string;
        emailSent: boolean;
    } | null>(null);
    const [copied, setCopied] = useState(false);

    // Inline Room Creation State
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newRoomName, setNewRoomName] = useState("");
    const [newRoomDuration, setNewRoomDuration] = useState(45);
    const [newRoomDifficulty, setNewRoomDifficulty] = useState<"Easy" | "Medium" | "Hard" | "Mixed">("Medium");
    const [creatingRoom, setCreatingRoom] = useState(false);

    // Fetch active rooms on mount
    const fetchRooms = async () => {
        try {
            const res = await getRoomsAction();
            if (res.success && res.rooms) {
                setRooms(res.rooms);
                if (res.rooms.length > 0 && !selectedRoomId) {
                    setSelectedRoomId(res.rooms[0].id);
                }
            } else {
                setError("Failed to load interview rooms");
            }
        } catch (err) {
            console.error("Failed to load rooms", err);
        } finally {
            setRoomsLoaded(true);
        }
    };

    useEffect(() => {
        fetchRooms();
    }, []);

    const handleCreateRoom = async () => {
        if (!newRoomName) return alert("Please enter a room name");
        setCreatingRoom(true);
        try {
            const result = await createRoomAction({
                name: newRoomName,
                duration: newRoomDuration,
                questions: 5,
                webcamRequired: true,
                codingEnabled: true,
                codingDifficulty: newRoomDifficulty,
                codingQuestions: 1,
                codingTime: 30,
                codingCategories: ["DSA"],
                strictness: 5,
                cheatingSensitivity: 5,
                interviewerPersona: "startup_cto",
                weights: { resume: 30, jd: 40, dsa: 30, behavioral: 0, systemDesign: 0 },
                jobDescription: "Technical assessment for " + newRoomName,
                experienceLevel: "Mid Level",
                skillsRequired: ["Software Engineering"],
                interviewType: "technical",
                difficulty: newRoomDifficulty,
            });
            if (result.success && result.roomId) {
                // Refresh list and auto-select
                const res = await getRoomsAction();
                if (res.success && res.rooms) {
                    setRooms(res.rooms);
                    setSelectedRoomId(result.roomId);
                }
                setShowCreateModal(false);
                setNewRoomName("");
            } else {
                alert("Failed to create room");
            }
        } catch (err) {
            console.error("Failed to create room:", err);
            alert("Error creating room");
        } finally {
            setCreatingRoom(false);
        }
    };

    const handleInvite = async () => {
        if (rooms.length === 0) {
            return setError("Please create an interview room first.");
        }
        if (!selectedRoomId) {
            return setError("Please select an interview room.");
        }
        if (!candidateName.trim()) {
            return setError("Please enter candidate name.");
        }
        if (!candidateEmail.trim()) {
            return setError("Please enter candidate email.");
        }
        if (!candidateEmail.includes("@")) {
            return setError("Please enter a valid candidate email.");
        }
        
        setLoading(true);
        setError("");
        
        try {
            const selectedRoom = rooms.find(r => r.id === selectedRoomId);
            const res = await fetch("/api/auth/invite/create", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    organizationId: selectedRoom?.organizationId,
                    roomId: selectedRoomId,
                    candidateEmail: candidateEmail,
                    candidateName: candidateName
                })
            });
            
            const data = await res.json();
            
            if (res.ok && data.success) {
                setSuccessData({
                    inviteUrl: data.inviteUrl,
                    candidateName,
                    candidateEmail,
                    roomName: selectedRoom?.name || "Selected Room",
                    emailSent: data.emailSent
                });
            } else {
                setError(data.error || "Failed to send invite");
            }
        } catch (err: any) {
            setError(err.message || "Failed to send invite");
        } finally {
            setLoading(false);
        }
    };

    const handleCopy = () => {
        if (successData) {
            navigator.clipboard.writeText(successData.inviteUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    const handleReset = () => {
        setSuccessData(null);
        setCandidateName("");
        setCandidateEmail("");
    };

    return (
        <div className="min-h-screen bg-brand-bg text-brand-fg p-8 font-sans pb-24 relative">
            <div className="max-w-3xl mx-auto mt-8 space-y-8">
                
                {/* Header */}
                <div className="flex items-center gap-4 border-b border-white/5 pb-6">
                    <Link href="/enterprise/dashboard" className="p-2 hover:bg-white/5 rounded-full transition">
                        <ArrowLeft size={24} />
                    </Link>
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight font-display bg-gradient-to-r from-white to-brand-fg/60 bg-clip-text text-transparent">
                            Invite Candidate
                        </h1>
                        <p className="text-brand-fg/60 mt-1">Generate and send a secure interview link.</p>
                    </div>
                </div>

                <AnimatePresence mode="wait">
                    {!successData ? (
                        <motion.div 
                            key="form"
                            initial={{ opacity: 0, y: 10 }} 
                            animate={{ opacity: 1, y: 0 }} 
                            exit={{ opacity: 0, y: -10 }}
                            className="space-y-8"
                        >
                            {error && (
                                <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm font-semibold flex items-center gap-2 animate-pulse">
                                    <span className="w-2 h-2 rounded-full bg-red-500" />
                                    {error}
                                </div>
                            )}
                            
                            {/* Select Room */}
                            <section className="glass-panel p-8 rounded-3xl border border-white/5 space-y-6">
                                <div className="flex items-center justify-between">
                                    <h2 className="text-xl font-bold flex items-center gap-2 text-white">
                                        <Building className="text-accent-green" size={20}/> 
                                        Select Interview Room
                                    </h2>
                                    {rooms.length > 0 && (
                                        <button 
                                            type="button"
                                            onClick={() => setShowCreateModal(true)}
                                            className="flex items-center gap-1.5 text-xs font-bold text-accent-green hover:text-accent-emerald transition-colors"
                                        >
                                            <Plus size={14} strokeWidth={2.5} /> Create New Room
                                        </button>
                                    )}
                                </div>
                                
                                <div className="space-y-4">
                                    {!roomsLoaded ? (
                                        <div className="p-4 bg-white/5 rounded-xl text-sm text-brand-fg/60 border border-white/5 flex flex-col items-center justify-center py-8">
                                            <Clock className="mb-2 opacity-50 animate-pulse" size={24} />
                                            <p>Loading active rooms...</p>
                                        </div>
                                    ) : rooms.length === 0 ? (
                                        <div className="p-8 bg-white/5 rounded-2xl border border-white/5 text-center flex flex-col items-center justify-center space-y-4">
                                            <Building className="text-brand-fg/30" size={36} />
                                            <div>
                                                <h3 className="font-bold text-base text-white">No interview rooms found</h3>
                                                <p className="text-xs text-brand-fg/50 mt-1">Please create a room to invite candidates.</p>
                                            </div>
                                            <button 
                                                type="button"
                                                onClick={() => setShowCreateModal(true)}
                                                className="px-5 py-2.5 bg-accent-green/10 border border-accent-green/30 text-accent-green font-bold text-xs rounded-xl hover:bg-accent-green/20 transition-all flex items-center gap-1.5"
                                            >
                                                <Plus size={14} strokeWidth={2.5} /> Create First Room
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 gap-3 max-h-60 overflow-y-auto pr-1">
                                            {rooms.map(room => (
                                                <label 
                                                    key={room.id}
                                                    className={`relative p-4 rounded-2xl border cursor-pointer transition-all flex items-center justify-between ${
                                                        selectedRoomId === room.id 
                                                        ? 'bg-accent-green/10 border-accent-green/50 ring-1 ring-accent-green' 
                                                        : 'bg-black/40 border-white/5 hover:bg-white/5'
                                                    }`}
                                                >
                                                    <input 
                                                        type="radio" 
                                                        name="room" 
                                                        value={room.id} 
                                                        checked={selectedRoomId === room.id}
                                                        onChange={() => setSelectedRoomId(room.id)}
                                                        className="sr-only" 
                                                    />
                                                    <div>
                                                        <div className="font-bold text-white">{room.name}</div>
                                                        <div className="text-xs text-brand-fg/50 flex gap-3 mt-1">
                                                            <span>{room.duration_minutes || (room.roomConfig as any)?.interviewDuration || 45} mins</span>
                                                            <span>•</span>
                                                            <span>{room.difficulty || (room.roomConfig as any)?.codingDifficulty || "Medium"}</span>
                                                        </div>
                                                    </div>
                                                    {selectedRoomId === room.id && <ShieldCheck className="text-accent-green" size={20} />}
                                                </label>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </section>

                            {/* Candidate Details */}
                            <section className="glass-panel p-8 rounded-3xl border border-white/5 space-y-6">
                                <h2 className="text-xl font-bold flex items-center gap-2 text-white">
                                    <User className="text-accent-green" size={20}/> 
                                    Candidate Details
                                </h2>
                                
                                <div className="space-y-6">
                                    <div>
                                        <label className="block text-xs font-bold text-brand-fg/60 uppercase tracking-wider mb-2">Full Name</label>
                                        <div className="relative">
                                            <User className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-fg/40" size={18} />
                                            <input 
                                                type="text" 
                                                value={candidateName}
                                                onChange={(e) => setCandidateName(e.target.value)}
                                                placeholder="e.g. Jane Doe"
                                                className="w-full bg-black/40 border border-white/10 rounded-xl pl-12 pr-4 py-3 focus:outline-none focus:border-accent-green/50 text-white transition-colors"
                                            />
                                        </div>
                                    </div>
                                    
                                    <div>
                                        <label className="block text-xs font-bold text-brand-fg/60 uppercase tracking-wider mb-2">Email Address</label>
                                        <div className="relative">
                                            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-fg/40" size={18} />
                                            <input 
                                                type="email" 
                                                value={candidateEmail}
                                                onChange={(e) => setCandidateEmail(e.target.value)}
                                                placeholder="e.g. jane@example.com"
                                                className="w-full bg-black/40 border border-white/10 rounded-xl pl-12 pr-4 py-3 focus:outline-none focus:border-accent-green/50 text-white transition-colors"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </section>

                            {/* Action Bar */}
                            <div className="flex justify-end gap-4 pt-4">
                                <Link href="/enterprise/dashboard" className="px-6 py-3 rounded-full text-brand-fg/70 hover:bg-white/5 hover:text-white transition font-medium">
                                    Cancel
                                </Link>
                                <button 
                                    type="button"
                                    onClick={handleInvite}
                                    disabled={loading || rooms.length === 0}
                                    className="px-8 py-3 bg-accent-green text-black font-semibold rounded-full hover:bg-accent-green/90 transition shadow-[0_0_20px_rgba(34,197,94,0.3)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                                >
                                    {loading ? <div className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin"/> : <Send size={20}/>}
                                    {loading ? "Sending..." : "Send Invite"}
                                </button>
                            </div>
                        </motion.div>
                    ) : (
                        <motion.div 
                            key="success"
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.98 }}
                            className="glass-panel p-8 rounded-3xl border border-accent-green/20 bg-accent-green/[0.02] space-y-6"
                        >
                            <div className="flex items-center gap-3 border-b border-white/5 pb-4">
                                <div className="p-2 bg-accent-green/10 rounded-xl text-accent-green">
                                    <Sparkles size={24} />
                                </div>
                                <div>
                                    <h2 className="text-xl font-bold text-white">Invitation Created Successfully</h2>
                                    <p className="text-xs text-brand-fg/50 mt-0.5">
                                        {successData.emailSent ? "Email sent to candidate." : "Invitation generated successfully. Email delivery skipped."}
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-4 bg-black/40 border border-white/5 p-6 rounded-2xl">
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <span className="block text-xs text-brand-fg/40 font-bold uppercase tracking-wider">Candidate</span>
                                        <span className="font-bold text-white mt-1 block">{successData.candidateName}</span>
                                        <span className="text-xs text-brand-fg/60">{successData.candidateEmail}</span>
                                    </div>
                                    <div>
                                        <span className="block text-xs text-brand-fg/40 font-bold uppercase tracking-wider">Interview Room</span>
                                        <span className="font-bold text-white mt-1 block">{successData.roomName}</span>
                                    </div>
                                </div>

                                <div className="border-t border-white/5 pt-4">
                                    <label className="block text-xs font-bold text-brand-fg/40 uppercase tracking-wider mb-2">Secure Invite Link</label>
                                    <div className="flex gap-2">
                                        <input 
                                            type="text" 
                                            readOnly 
                                            value={successData.inviteUrl} 
                                            className="w-full bg-black/60 border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-fg/80 font-mono outline-none"
                                        />
                                        <button 
                                            onClick={handleCopy}
                                            className="px-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition flex items-center justify-center text-white"
                                            title="Copy link"
                                        >
                                            {copied ? <Check size={18} className="text-accent-green" /> : <Copy size={18} />}
                                        </button>
                                        <a 
                                            href={successData.inviteUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="px-4 bg-accent-green hover:bg-accent-green/90 rounded-xl transition flex items-center justify-center text-black"
                                            title="Open link"
                                        >
                                            <ExternalLink size={18} />
                                        </a>
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-2">
                                <Link href="/enterprise/rooms" className="px-6 py-3 rounded-xl hover:bg-white/5 text-brand-fg/70 transition text-sm">
                                    View All Rooms
                                </Link>
                                <button 
                                    onClick={handleReset}
                                    className="px-6 py-3 bg-accent-green text-black font-semibold rounded-xl hover:bg-accent-green/90 transition text-sm"
                                >
                                    Invite Another Candidate
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Inline Creation Modal */}
            <AnimatePresence>
                {showCreateModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="glass-panel max-w-md w-full p-6 border border-white/10 rounded-3xl bg-brand-bg/95 space-y-6 shadow-2xl"
                        >
                            <div className="flex items-center justify-between border-b border-white/5 pb-4">
                                <h3 className="text-lg font-bold text-white">Create Interview Room</h3>
                                <button onClick={() => setShowCreateModal(false)} className="p-1 hover:bg-white/5 rounded-full transition">
                                    <X size={18} />
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-brand-fg/60 uppercase tracking-wider mb-2">Room Name</label>
                                    <input 
                                        type="text"
                                        value={newRoomName}
                                        onChange={(e) => setNewRoomName(e.target.value)}
                                        placeholder="e.g. Senior Frontend Developer"
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 focus:outline-none focus:border-accent-green/50 text-white"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-brand-fg/60 uppercase tracking-wider mb-2">Duration (minutes)</label>
                                    <select 
                                        value={newRoomDuration}
                                        onChange={(e) => setNewRoomDuration(Number(e.target.value))}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 focus:outline-none focus:border-accent-green/50 text-white"
                                    >
                                        <option value={30}>30 mins</option>
                                        <option value={45}>45 mins</option>
                                        <option value={60}>60 mins</option>
                                        <option value={90}>90 mins</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-brand-fg/60 uppercase tracking-wider mb-2">Coding Difficulty</label>
                                    <select 
                                        value={newRoomDifficulty}
                                        onChange={(e) => setNewRoomDifficulty(e.target.value as any)}
                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 focus:outline-none focus:border-accent-green/50 text-white"
                                    >
                                        <option value="Easy">Easy</option>
                                        <option value="Medium">Medium</option>
                                        <option value="Hard">Hard</option>
                                        <option value="Mixed">Mixed</option>
                                    </select>
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-2">
                                <button 
                                    onClick={() => setShowCreateModal(false)}
                                    className="px-4 py-2 rounded-xl hover:bg-white/5 text-brand-fg/70 transition text-sm"
                                >
                                    Cancel
                                </button>
                                <button 
                                    onClick={handleCreateRoom}
                                    disabled={creatingRoom || !newRoomName}
                                    className="px-5 py-2.5 bg-accent-green text-black font-semibold rounded-xl hover:bg-accent-green/90 transition text-sm disabled:opacity-50 flex items-center gap-1.5"
                                >
                                    {creatingRoom ? "Creating..." : "Create Room"}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
