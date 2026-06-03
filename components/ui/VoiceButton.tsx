import { Mic } from "lucide-react";
import { motion } from "framer-motion";

type Props = {
    isListening: boolean;
    startListening: () => void;
    stopListening: () => void;
    transcript?: string;
};

export default function VoiceButton({
    isListening,
    startListening,
    stopListening,
    transcript = ""
}: Props) {
    return (
        <div className="flex flex-col items-center gap-4 w-full">
            <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={isListening ? stopListening : startListening}
                className={`relative flex items-center gap-3 rounded-full border px-6 py-3 transition-all duration-300 font-semibold shadow-md overflow-hidden ${
                    isListening
                        ? "border-red-500/50 bg-red-500/10 text-red-500 hover:bg-red-500/20"
                        : "border-brand-fg/10 dark:border-white/10 bg-brand-fg/[0.02] dark:bg-white/[0.02] text-brand-fg hover:border-accent-green/30"
                }`}
            >
                {isListening && (
                    <span className="absolute inset-0 w-full h-full bg-red-500/20 animate-ping -z-10 rounded-full" />
                )}
                
                <Mic size={18} className={isListening ? "animate-pulse" : ""} />
                
                <span className="relative z-10">{isListening ? "Stop Recording" : "Voice Answer"}</span>
            </motion.button>
            
            {/* Live Transcript Preview */}
            {isListening && transcript && (
                <div className="w-full max-w-2xl bg-black/20 border border-white/5 p-4 rounded-xl text-center">
                    <p className="text-sm text-gray-400 italic">" {transcript} "</p>
                </div>
            )}
        </div>
    );
}