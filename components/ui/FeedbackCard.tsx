import { motion } from "framer-motion";
import { CheckCircle } from "lucide-react";

type Props = {
    feedback: string;
};

export default function FeedbackCard({
    feedback,
}: Props) {
    if (!feedback) return null;

    return (
        <motion.div 
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mt-8 rounded-3xl glass-panel bg-accent-green/5 border border-accent-green/20 p-6 shadow-sm"
        >
            <div className="flex items-center gap-2 mb-4">
                <CheckCircle size={18} className="text-accent-green" />
                <h3 className="text-lg font-bold tracking-tight text-brand-fg">
                    AI Feedback
                </h3>
            </div>
            <p className="whitespace-pre-line text-sm md:text-base leading-relaxed text-brand-fg/80">
                {feedback}
            </p>
        </motion.div>
    );
}