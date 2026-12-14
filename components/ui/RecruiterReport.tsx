"use client";

import { motion } from "framer-motion";
import { CheckCircle, AlertTriangle, ShieldAlert, Brain, Target, Shield, Users, LineChart, Download } from "lucide-react";
import type { EvaluationResult } from "@/lib/evaluation/validation";
import { exportToPDF } from "@/lib/utils/exportPdf";

type Props = {
    evaluations: EvaluationResult[];
    candidateName?: string;
    sessionId?: string;
};

export default function RecruiterReport({ evaluations, candidateName = "Candidate", sessionId }: Props) {
    if (!evaluations || evaluations.length === 0) {
        return (
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-5xl mx-auto space-y-4 mt-12 p-8 glass-panel bg-brand-bg/60 border-accent-green/20 rounded-[32px] text-center"
            >
                <h2 className="text-2xl font-bold tracking-tight text-brand-fg">No Scored Answers</h2>
                <p className="text-sm text-brand-fg/60 max-w-md mx-auto">
                    This interview ended before any answer could be evaluated, so there is no
                    performance report to show. Your recruiter has been notified that the session
                    is complete.
                </p>
            </motion.div>
        );
    }

    // Aggregate scores across the interview, handling mixed evaluation types (Voice vs Code)
    const validTech = evaluations.filter(e => typeof e.technical_score === 'number');
    const validComm = evaluations.filter(e => typeof e.communication_score === 'number');
    const validArch = evaluations.filter(e => typeof e.architecture_score === 'number');
    const validAuth = evaluations.filter(e => typeof e.authenticity_score === 'number');
    const validCoding = evaluations.filter(e => typeof (e as any).overall_score === 'number');

    const avgTech = validTech.length > 0 ? Math.round(validTech.reduce((acc, curr) => acc + curr.technical_score!, 0) / validTech.length) : 0;
    const avgComm = validComm.length > 0 ? Math.round(validComm.reduce((acc, curr) => acc + curr.communication_score!, 0) / validComm.length) : 0;
    const avgArch = validArch.length > 0 ? Math.round(validArch.reduce((acc, curr) => acc + curr.architecture_score!, 0) / validArch.length) : 0;
    const avgAuth = validAuth.length > 0 ? Math.round(validAuth.reduce((acc, curr) => acc + curr.authenticity_score!, 0) / validAuth.length) : 100;
    const avgCoding = validCoding.length > 0 ? Math.round(validCoding.reduce((acc, curr) => acc + (curr as any).overall_score!, 0) / validCoding.length) : 0;
    
    // Extract suspicious claims
    const allSuspiciousClaims = evaluations.flatMap(e => e.suspicious_claims || []);

    const components = [avgTech, avgComm, avgArch, avgCoding > 0 ? (avgCoding / 10) : 0].filter(c => c > 0);
    const overallScore = components.length > 0 ? Math.round(components.reduce((a, b) => a + b, 0) / components.length) : 0;
    const recommendation = overallScore >= 8 ? "Strong Hire" : overallScore >= 6 ? "Hire" : overallScore >= 4 ? "Borderline" : "Reject";

    return (
        <motion.div 
            id="recruiter-report"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-5xl mx-auto space-y-8 mt-12 p-8 glass-panel bg-brand-bg/60 border-accent-green/20 rounded-[32px]"
        >
            <div className="text-center space-y-2">
                <h2 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-accent-green to-emerald-400 bg-clip-text text-transparent">
                    Executive Recruiter Report
                </h2>
                <div className="flex items-center justify-center gap-4">
                    <p className="text-brand-fg/50 uppercase tracking-widest text-sm">Post-Interview Analysis</p>
                    <button 
                        onClick={() => exportToPDF(evaluations, `${candidateName.replace(/\s+/g, "_")}_Interview_Report`, candidateName, sessionId)}
                        className="flex items-center gap-2 text-xs text-accent-green border border-accent-green/30 hover:bg-accent-green/10 px-3 py-1.5 rounded-full transition-colors"
                    >
                        <Download size={14} /> Export PDF
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="md:col-span-1 glass-panel p-6 rounded-2xl flex flex-col items-center justify-center border-accent-green/10">
                    <div className="text-sm uppercase tracking-wider text-brand-fg/50 mb-2">Final Decision</div>
                    <div className={`text-3xl font-bold ${recommendation.includes("Hire") && !recommendation.includes("No Hire") ? "text-accent-green" : "text-red-500"}`}>
                        {recommendation}
                    </div>
                </div>
                
                <div className={`md:col-span-3 grid grid-cols-2 ${validCoding.length > 0 ? 'md:grid-cols-5' : 'md:grid-cols-4'} gap-4`}>
                    <ScoreCard icon={<Brain size={18} />} title="Technical" score={avgTech} max={10} />
                    <ScoreCard icon={<Users size={18} />} title="Behavioral" score={avgComm} max={10} />
                    <ScoreCard icon={<Target size={18} />} title="Architecture" score={avgArch} max={10} />
                    {validCoding.length > 0 && <ScoreCard icon={<LineChart size={18} />} title="Coding" score={avgCoding} max={100} />}
                    <ScoreCard icon={<Shield size={18} />} title="Authenticity" score={avgAuth} max={100} />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
                <div className="space-y-4">
                    <h3 className="text-lg font-semibold flex items-center gap-2 border-b border-white/5 pb-2">
                        <LineChart size={18} className="text-accent-green" /> 
                        Key Strengths
                    </h3>
                    <ul className="space-y-3">
                        {evaluations[0]?.strengths?.slice(0, 4).map((s, i) => (
                            <li key={i} className="flex items-start gap-3 text-sm text-brand-fg/80 bg-white/5 p-3 rounded-xl border border-white/5">
                                <CheckCircle size={16} className="text-accent-green shrink-0 mt-0.5" />
                                <span>{s}</span>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="space-y-4">
                    <h3 className="text-lg font-semibold flex items-center gap-2 border-b border-white/5 pb-2">
                        <AlertTriangle size={18} className="text-amber-500" /> 
                        Areas of Concern
                    </h3>
                    <ul className="space-y-3">
                        {evaluations[0]?.weaknesses?.slice(0, 4).map((w, i) => (
                            <li key={i} className="flex items-start gap-3 text-sm text-brand-fg/80 bg-white/5 p-3 rounded-xl border border-white/5">
                                <AlertTriangle size={16} className="text-amber-500 shrink-0 mt-0.5" />
                                <span>{w}</span>
                            </li>
                        ))}
                        {allSuspiciousClaims.length > 0 && (
                            <li className="flex items-start gap-3 text-sm text-red-400 bg-red-500/10 p-3 rounded-xl border border-red-500/20">
                                <ShieldAlert size={16} className="text-red-500 shrink-0 mt-0.5" />
                                <span>Detected {allSuspiciousClaims.length} potentially exaggerated claims regarding experience.</span>
                            </li>
                        )}
                    </ul>
                </div>
            </div>

        </motion.div>
    );
}

function ScoreCard({ icon, title, score, max }: { icon: React.ReactNode, title: string, score: number, max: number }) {
    const percentage = (score / max) * 100;
    const colorClass = percentage >= 80 ? "bg-accent-green" : percentage >= 50 ? "bg-amber-500" : "bg-red-500";
    
    return (
        <div className="glass-panel p-4 rounded-2xl border-white/5 flex flex-col justify-between h-full">
            <div className="flex items-center gap-2 text-brand-fg/60 text-xs uppercase tracking-wider mb-3">
                {icon}
                {title}
            </div>
            <div>
                <div className="flex items-end gap-1 mb-2">
                    <span className="text-2xl font-bold">{score}</span>
                    <span className="text-sm text-brand-fg/40 mb-1">/ {max}</span>
                </div>
                <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div className={`h-full ${colorClass} rounded-full`} style={{ width: `${percentage}%` }} />
                </div>
            </div>
        </div>
    );
}
