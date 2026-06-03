import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

type Props = {
    question: string;
    resumeText: string;
};

export default function QuestionCard({
    question,
    resumeText,
}: Props) {
    return (
        <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-10 rounded-3xl glass-panel bg-brand-fg/[0.02] dark:bg-white/[0.02] border border-brand-fg/5 dark:border-white/5 p-8 relative overflow-hidden shadow-sm"
        >
            <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-accent-green to-accent-emerald" />
            <div className="flex items-center gap-2 mb-4">
                <Sparkles size={16} className="text-accent-green" />
                <p className="text-xs font-bold uppercase tracking-wider text-brand-fg/50">
                    {resumeText ? "AI Personalized Interview Question" : "Interview Question"}
                </p>
            </div>
            <h2 className="text-xl md:text-2xl font-medium leading-relaxed text-brand-fg">
                {question}
            </h2>
        </motion.div>
    );
}