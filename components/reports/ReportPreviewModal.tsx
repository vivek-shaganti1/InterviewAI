"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Download, RefreshCw, FileText } from "lucide-react";

interface ReportPreviewModalProps {
    isOpen: boolean;
    onClose: () => void;
    reportId: string | null;
    candidateName: string;
}

export default function ReportPreviewModal({ isOpen, onClose, reportId, candidateName }: ReportPreviewModalProps) {
    const [isRegenerating, setIsRegenerating] = useState(false);
    // 0 shows the saved report; each click rebuilds it and reloads the preview.
    const [refreshCount, setRefreshCount] = useState(0);

    if (!isOpen) return null;

    const handleRegenerate = () => {
        setIsRegenerating(true);
        setRefreshCount((n) => n + 1);
    };

    const handleDownload = () => {
        // Trigger download of the PDF
        window.open(`/api/reports/generate?reportId=${reportId}&download=true`, '_blank');
    };

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
                <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onClose}
                    className="absolute inset-0 bg-brand-bg/80 backdrop-blur-sm"
                />
                
                <motion.div 
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 20 }}
                    className="relative w-full max-w-6xl max-h-[90vh] flex flex-col glass-panel border border-white/10 rounded-2xl overflow-hidden bg-brand-bg/90 shadow-2xl"
                >
                    {/* Header */}
                    <div className="flex items-center justify-between p-4 border-b border-white/10 bg-white/5">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-accent-green/20 text-accent-green rounded-lg">
                                <FileText size={20} />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-brand-fg">{candidateName} - Executive Report</h2>
                                <p className="text-xs text-brand-fg/60 font-mono">{reportId}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <button 
                                onClick={handleRegenerate}
                                disabled={isRegenerating}
                                className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-brand-fg/80 hover:text-brand-fg hover:bg-white/10 rounded-lg transition-colors disabled:opacity-50"
                            >
                                <RefreshCw size={14} className={isRegenerating ? "animate-spin" : ""} />
                                Regenerate
                            </button>
                            <button 
                                onClick={handleDownload}
                                className="flex items-center gap-2 px-4 py-1.5 text-sm font-bold text-brand-bg bg-accent-green hover:bg-emerald-400 rounded-lg transition-colors shadow-[0_0_10px_rgba(0,200,117,0.3)]"
                            >
                                <Download size={14} />
                                Download PDF
                            </button>
                            <div className="w-px h-6 bg-white/10 mx-1" />
                            <button 
                                onClick={onClose}
                                className="p-2 text-brand-fg/60 hover:text-red-400 hover:bg-white/5 rounded-lg transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
                        {/* PDF Viewer (Left) */}
                        <div className="flex-1 bg-black/20 p-4 overflow-hidden relative">
                            {isRegenerating ? (
                                <div className="absolute inset-0 flex flex-col items-center justify-center bg-brand-bg/50 backdrop-blur-md z-10">
                                    <RefreshCw size={32} className="text-accent-green animate-spin mb-4" />
                                    <p className="text-brand-fg font-medium animate-pulse">Rebuilding the report...</p>
                                </div>
                            ) : null}
                            <iframe 
                                key={refreshCount}
                                src={`/api/reports/generate?reportId=${reportId}${refreshCount > 0 ? "&refresh=true" : ""}`}
                                onLoad={() => setIsRegenerating(false)}
                                className="w-full h-full rounded-xl border border-white/5 bg-white shadow-inner"
                                title="Report PDF Preview"
                            />
                        </div>

                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );
}
