"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { Camera, Mic, ShieldCheck, ArrowRight } from "lucide-react";

export default function InterviewLobby() {
  const [roomCode, setRoomCode] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const router = useRouter();

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode) return;
    
    setIsVerifying(true);
    // Mock API verification
    setTimeout(() => {
      // Create a mock session ID for the demo
      const sessionId = `sess-${Math.random().toString(36).substr(2, 9)}`;
      router.push(`/interview/session/${sessionId}`);
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-brand-bg flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md glass-panel p-8 rounded-3xl"
      >
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-accent-green/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-accent-green/30 shadow-[0_0_15px_rgba(0,255,135,0.2)]">
            <ShieldCheck size={32} className="text-accent-green" />
          </div>
          <h1 className="text-2xl font-bold text-brand-fg">Join Interview</h1>
          <p className="text-brand-fg/60 mt-2 text-sm">Enter your secure room code to begin the AI evaluation.</p>
        </div>

        <form onSubmit={handleJoin} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-brand-fg mb-2">Room Code</label>
            <input 
              type="text" 
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="e.g. AX7K2P"
              className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-brand-fg text-center text-xl tracking-widest font-mono focus:border-accent-green focus:outline-none transition-colors uppercase"
              required
            />
          </div>

          <div className="p-4 bg-white/5 rounded-xl border border-white/5 space-y-3">
            <h3 className="text-sm font-medium text-brand-fg mb-2">System Checks</h3>
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-brand-fg/70"><Camera size={16} /> Webcam Access</span>
              <span className="text-accent-green font-medium">Ready</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-brand-fg/70"><Mic size={16} /> Microphone Access</span>
              <span className="text-accent-green font-medium">Ready</span>
            </div>
          </div>

          <button 
            type="submit"
            disabled={isVerifying || !roomCode}
            className="w-full bg-accent-green text-black font-bold py-3.5 rounded-xl hover:bg-emerald-400 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-[0_0_15px_rgba(0,255,135,0.3)]"
          >
            {isVerifying ? (
              <span className="animate-pulse">Verifying Identity...</span>
            ) : (
              <>Join Secure Room <ArrowRight size={18} /></>
            )}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
