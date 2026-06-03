import { motion } from "framer-motion";

type Props = {
    title: string;
    value: string | number;
};

export default function StatCard({
    title,
    value,
}: Props) {
    return (
        <motion.div 
            whileHover={{ y: -4 }}
            className="rounded-3xl glass-panel bg-brand-bg/40 border border-brand-fg/5 dark:border-white/5 p-5 shadow-sm transition-all duration-300 hover:shadow-md"
        >
            <p className="text-xs font-bold uppercase tracking-wider text-brand-fg/50">
                {title}
            </p>
            <h3 className="mt-2 text-xl font-bold tracking-tight text-brand-fg">
                {value}
            </h3>
        </motion.div>
    );
}