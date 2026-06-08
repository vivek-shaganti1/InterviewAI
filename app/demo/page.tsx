"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Camera, Mic, ShieldCheck, PlayCircle, Loader2, Video, CheckCircle2, Lock } from "lucide-react";
import { useRouter } from "next/navigation";

export default function PublicDemoPage() {
    const router = useRouter();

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
        } catch (e) { /* ignore */ }
    };

    useEffect(() => {
        const runChecks = async () => {
            await new Promise(r => setTimeout(r, 600));
            setChecks(prev => ({...prev, camera: "passed"}));
            playBeep(440, "sine", 0.1, 0.05);
            
            await new Promise(r => setTimeout(r, 400));
            setChecks(prev => ({...prev, mic: "passed"}));
            playBeep(554, "sine", 0.1, 0.05);
            
            await new Promise(r => setTimeout(r, 500));
            setChecks(prev => ({...prev, network: "passed"}));
            playBeep(659, "sine", 0.1, 0.05);
            
            await new Promise(r => setTimeout(r, 800));
            setChecks(prev => ({...prev, ai: "passed"}));
            playBeep(880, "sine", 0.3, 0.1);

            setAllPassed(true);
        };
        runChecks();
    }, []);

    const handleJoin = () => {
        setJoining(true);
        playBeep(200, "square", 0.5, 0.1);
        playBeep(300, "square", 0.5, 0.1);
        setTimeout(() => {
            // Push to the simulated Replay / Live Demo Dashboard
            router.push(`/demo/replay`);
        }, 1500);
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
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-500/5 via-brand-bg to-brand-bg pointer-events-none" />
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
                        className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-blue-500/10 border border-blue-500/30 mb-2 shadow-[0_0_30px_rgba(59,130,246,0.2)]"
                    >
                        <Lock size={28} className="text-blue-500" />
                    </motion.div>
                    <h1 className="text-3xl font-bold tracking-tight">Public Demo Initialization</h1>
                    <p className="text-brand-fg/50">Experience the <span className="font-mono text-blue-400 tracking-widest">Enterprise OS</span></p>
                </div>

                <div className="glass-panel p-6 rounded-[32px] border border-white/10 space-y-4 shadow-2xl bg-black/40 backdrop-blur-xl relative overflow-hidden">
                    <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                    <CheckItem label="Mounting Sandbox" icon={<Camera size={18} />} status={checks.camera} delay={0.1} />
                    <CheckItem label="Connecting Groq LPU" icon={<Mic size={18} />} status={checks.mic} delay={0.2} />
                    <CheckItem label="Validating Telemetry" icon={<ShieldCheck size={18} />} status={checks.network} delay={0.3} />
                    <CheckItem label="Launching Replay Matrix" icon={<PlayCircle size={18} />} status={checks.ai} delay={0.4} />
                </div>

                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: allPassed ? 1 : 0, y: allPassed ? 0 : 10 }}
                    transition={{ duration: 0.4 }}
                    className="flex justify-center relative"
                >
                    {allPassed && (
                        <div className="absolute inset-0 bg-blue-500/20 blur-[40px] rounded-full pointer-events-none" />
                    )}
                    <button 
                        onClick={handleJoin}
                        disabled={!allPassed || joining}
                        className={`
                            px-8 py-4 rounded-full font-bold text-lg flex items-center gap-2 transition-all w-full justify-center relative overflow-hidden
                            ${allPassed 
                                ? 'bg-blue-500 text-white hover:bg-blue-600 shadow-[0_0_30px_rgba(59,130,246,0.4)] hover:scale-105 active:scale-95' 
                                : 'bg-white/5 text-white/30 cursor-not-allowed'}
                        `}
                    >
                        {joining ? (
                            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2">
                                <Loader2 size={24} className="animate-spin" />
                                Booting Simulation...
                            </motion.div>
                        ) : (
                            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2">
                                Launch Public Demo
                                <CheckCircle2 size={24} />
                            </motion.div>
                        )}
                    </button>
                </motion.div>
            </motion.div>
        </div>
    );
}
