"use client";
import { motion } from 'framer-motion';

export default function PlatformOverviewPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <h1 className="text-4xl font-bold tracking-tight text-[#00ff87]">Platform Overview</h1>
      <p className="text-lg text-gray-400">
        Detailed documentation for Platform Overview.
      </p>
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="aspect-video bg-white/5 border border-white/10 rounded-xl flex flex-col items-center justify-center overflow-hidden relative"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-[#00ff87]/10 to-transparent pointer-events-none" />
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 20, ease: "linear" }}
          className="w-32 h-32 border border-[#34d399]/30 border-t-[#34d399] rounded-full flex items-center justify-center"
        >
          <div className="w-16 h-16 bg-[#00ff87]/20 rounded-full blur-xl" />
        </motion.div>
        <p className="mt-4 text-sm text-gray-500 font-mono">[Platform Overview Diagram Placeholder]</p>
      </motion.div>

      <div className="space-y-6 text-gray-300">
        <h2 className="text-2xl font-semibold text-white">Overview</h2>
        <p>
          This section covers the core concepts and implementation details of the Platform Overview module.
        </p>
      </div>
    </div>
  );
}
