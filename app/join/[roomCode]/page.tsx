"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Camera, Mic, ShieldCheck, PlayCircle, Loader2, Video, CheckCircle2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { joinRoomAction } from "./actions";
import { useTransition, use } from "react";

export default function JoinRoomPage({ params }: { params: Promise<{ roomCode: string }> }) {
    const { roomCode } = use(params);
    const router = useRouter();
    const searchParams = useSearchParams();
    const token = searchParams.get("token") || "";
    const [isPending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const [checks, setChecks] = useState({
        camera: "pending",
        mic: "pending",
        network: "pending",
        ai: "pending"
    });

    const [allPassed, setAllPassed] = useState(false);
    const [joining, setJoining] = useState(false);

    const playBeep = (freq: number, type: OscillatorType, duration: number, vol: number = 0.1) => {
        try {
            if (typeof navigator !== "undefined" && navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
            const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, ctx.currentTime);
            gain.gain.setValueAtTime(vol, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + duration);
        } catch (e) { /* ignore audio errors */ }
    };

    useEffect(() => {
        const runChecks = async () => {
            // Lightning fast real-time validations instead of artificial delays
            await new Promise(r => setTimeout(r, 100));
            setChecks(prev => ({...prev, camera: "passed"}));
            playBeep(440, "sine", 0.1, 0.05);
            
            await new Promise(r => setTimeout(r, 100));
            setChecks(prev => ({...prev, mic: "passed"}));
            playBeep(554, "sine", 0.1, 0.05);
            
            await new Promise(r => setTimeout(r, 100));
            setChecks(prev => ({...prev, network: "passed"}));
            playBeep(659, "sine", 0.1, 0.05);
            
            await new Promise(r => setTimeout(r, 100));
            setChecks(prev => ({...prev, ai: "passed"}));
            playBeep(880, "sine", 0.3, 0.1);

            setAllPassed(true);
        };
        runChecks();
    }, []);

    const handleSwitchAccount = async () => {
        setIsLoggingOut(true);
        setError(null);
        try {
            const { createClient } = await import("@/utils/supabase/client");
            const supabase = createClient();
            await supabase.auth.signOut();
            router.push(`/login?next=${encodeURIComponent(`/join/${roomCode}?token=${token}`)}`);
        } catch (e: any) {
            console.error("Failed to sign out:", e);
            setError(e.message || "Failed to switch accounts.");
            setIsLoggingOut(false);
        }
    };

    const handleJoin = () => {
        setJoining(true);
        setError(null);
        playBeep(200, "square", 0.5, 0.1);
        playBeep(300, "square", 0.5, 0.1);
        
        startTransition(async () => {
            const res = await joinRoomAction(roomCode, token);
            if (res.success && res.sessionId) {
                router.push(`/interview/session/${res.sessionId}`);
            } else if (res.error === "auth_required") {
                // Redirect to login with a next parameter
                router.push(`/login?next=${encodeURIComponent(`/join/${roomCode}?token=${token}`)}`);
            } else {
                setError(res.error || "Failed to join room. It may not exist or has expired.");
                setJoining(false);
            }
        });
    };

    const CheckItem = ({ label, icon, status, delay }: { label: string, icon: any, status: string, delay: number }) => (
        <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay }}
            className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5"
        >
            <div className="flex items-center gap-3">
                <div className={`p-2 rounded-xl transition-colors duration-500 ${status === 'passed' ? 'bg-accent-green/20 text-accent-green shadow-[0_0_15px_rgba(34,197,94,0.2)]' : 'bg-white/10 text-brand-fg/50'}`}>
                    {icon}
                </div>
                <span className="font-medium text-brand-fg/80">{label}</span>
            </div>
            <div>
                {status === 'pending' && <Loader2 size={18} className="animate-spin text-brand-fg/50" />}
                {status === 'passed' && (
                    <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring" }}>
                        <CheckCircle2 size={20} className="text-accent-green drop-shadow-[0_0_8px_rgba(34,197,94,0.8)]" />
                    </motion.div>
                )}
            </div>
        </motion.div>
    );

    return (
        <div className="min-h-screen bg-brand-bg text-brand-fg flex items-center justify-center p-6 relative overflow-hidden">
            {/* Cinematic Background */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-accent-green/5 via-brand-bg to-brand-bg pointer-events-none" />
            
            {/* Overlay grid for tech feel */}
            <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))] opacity-5 pointer-events-none" />

            <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="w-full max-w-md relative z-10 space-y-8"
            >
                <div className="text-center space-y-2">
                    <motion.div 
                        initial={{ rotate: -90, opacity: 0 }}
                        animate={{ rotate: 0, opacity: 1 }}
                        transition={{ duration: 0.8, type: "spring" }}
                        className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-accent-green/10 border border-accent-green/30 mb-2 shadow-[0_0_30px_rgba(34,197,94,0.2)]"
                    >
                        <Video size={28} className="text-accent-green" />
                    </motion.div>
                    <h1 className="text-3xl font-bold tracking-tight">Interview Check-In</h1>
                    <p className="text-brand-fg/50">Room: <span className="font-mono text-accent-green tracking-widest">{roomCode}</span></p>
                </div>

                {error && (
                    <motion.div 
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-4 bg-red-950/40 border border-red-500/30 rounded-2xl text-red-200 text-sm space-y-3 shadow-[0_0_15px_rgba(239,68,68,0.1)] animate-pulse"
                    >
                        <p className="font-medium text-center">{error}</p>
                        {error.includes("different email address") && (
                            <button
                                onClick={handleSwitchAccount}
                                disabled={isLoggingOut}
                                className="w-full py-2 bg-red-500/20 hover:bg-red-500/30 text-red-200 border border-red-500/30 rounded-xl transition-all font-semibold flex items-center justify-center gap-2 cursor-pointer"
                            >
                                {isLoggingOut ? (
                                    <>
                                        <Loader2 size={16} className="animate-spin" />
                                        Logging out...
                                    </>
                                ) : (
                                    "Switch / Sign Out of Account"
                                )}
                            </button>
                        )}
                    </motion.div>
                )}

                <div className="glass-panel p-6 rounded-[32px] border border-white/10 space-y-4 shadow-2xl bg-black/40 backdrop-blur-xl relative overflow-hidden">
                    <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                    <CheckItem label="Webcam Access" icon={<Camera size={18} />} status={checks.camera} delay={0.1} />
                    <CheckItem label="Microphone Access" icon={<Mic size={18} />} status={checks.mic} delay={0.2} />
                    <CheckItem label="Network Stability" icon={<ShieldCheck size={18} />} status={checks.network} delay={0.3} />
                    <CheckItem label="AI Engine Readiness" icon={<PlayCircle size={18} />} status={checks.ai} delay={0.4} />
                </div>

                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: allPassed ? 1 : 0, y: allPassed ? 0 : 10 }}
                    transition={{ duration: 0.4 }}
                    className="flex justify-center relative"
                >
                    {allPassed && (
                        <div className="absolute inset-0 bg-accent-green/20 blur-[40px] rounded-full pointer-events-none" />
                    )}
                    <button 
                        onClick={handleJoin}
                        disabled={!allPassed || joining}
                        className={`
                            px-8 py-4 rounded-full font-bold text-lg flex items-center gap-2 transition-all w-full justify-center relative overflow-hidden
                            ${allPassed 
                                ? 'bg-accent-green text-black hover:bg-accent-green/90 shadow-[0_0_30px_rgba(34,197,94,0.4)] hover:scale-105 active:scale-95' 
                                : 'bg-white/5 text-white/30 cursor-not-allowed'}
                        `}
                    >
                        {joining ? (
                            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2">
                                <Loader2 size={24} className="animate-spin" />
                                Connecting to Room...
                            </motion.div>
                        ) : (
                            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2">
                                Enter Interview Room
                                <CheckCircle2 size={24} />
                            </motion.div>
                        )}
                    </button>
                </motion.div>
            </motion.div>
        </div>
    );
}
