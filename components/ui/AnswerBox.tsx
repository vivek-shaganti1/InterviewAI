import { motion } from "framer-motion";

type Props = {
    answer: string;
    setAnswer: (value: string) => void;
};

export default function AnswerBox({
    answer,
    setAnswer,
}: Props) {
    return (
        <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8"
        >
            <textarea
                id="answer-textarea"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Type your answer here..."
                className="answer-textarea min-h-[180px] w-full rounded-3xl border border-brand-fg/5 dark:border-white/5 bg-brand-fg/[0.02] dark:bg-white/[0.02] p-6 outline-none text-brand-fg placeholder:text-brand-fg/30 focus:bg-brand-fg/[0.04] focus:border-accent-green/50 focus:ring-1 focus:ring-accent-green/50 transition-all resize-none shadow-sm"
            />
        </motion.div>
    );
}