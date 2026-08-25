"use client";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { Camera, Mic, ShieldCheck, ArrowRight } from "lucide-react";

export default function InterviewLobby() {
  const [roomCode, setRoomCode] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [deviceStatus, setDeviceStatus] = useState<{ camera: string; mic: string }>({
    camera: "Checking...",
    mic: "Checking...",
  });
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const router = useRouter();

  // Real device probe instead of hardcoded "Ready" labels.
  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;

    const probe = async () => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        if (cancelled) return;
        setDeviceStatus({ camera: "Unsupported", mic: "Unsupported" });
        setDeviceError("This browser does not support camera and microphone access.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (cancelled) return;
        setDeviceStatus({
          camera: stream.getVideoTracks().length > 0 ? "Ready" : "Not detected",
          mic: stream.getAudioTracks().length > 0 ? "Ready" : "Not detected",
        });
      } catch (err) {
        if (cancelled) return;
        setDeviceStatus({ camera: "Blocked", mic: "Blocked" });
        setDeviceError("Camera and microphone access is required. Please allow both and reload this page.");
      } finally {
        stream?.getTracks().forEach((t) => t.stop());
      }
    };

    probe();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode) return;

    // Sessions are created server-side by the invite flow. Send the candidate to
    // the real check-in page for this room rather than inventing a session id.
    setIsVerifying(true);
    router.push(`/join/${encodeURIComponent(roomCode)}`);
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
              <span className={`font-medium ${deviceStatus.camera === "Ready" ? "text-accent-green" : "text-brand-fg/50"}`}>{deviceStatus.camera}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-brand-fg/70"><Mic size={16} /> Microphone Access</span>
              <span className={`font-medium ${deviceStatus.mic === "Ready" ? "text-accent-green" : "text-brand-fg/50"}`}>{deviceStatus.mic}</span>
            </div>
            {deviceError && (
              <p className="text-xs text-red-400 leading-relaxed">{deviceError}</p>
            )}
          </div>

          <button 
            type="submit"
            disabled={isVerifying || !roomCode}
            className="w-full bg-accent-green text-black font-bold py-3.5 rounded-xl hover:bg-emerald-400 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-[0_0_15px_rgba(0,255,135,0.3)]"
          >
            {isVerifying ? (
              <span className="animate-pulse">Opening Check-In...</span>
            ) : (
              <>Join Secure Room <ArrowRight size={18} /></>
            )}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
