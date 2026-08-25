"use client";

import React, { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { UploadCloud, CheckCircle, AlertCircle, FileText, Loader2 } from "lucide-react";
import type { CandidateIntelligence } from "@/lib/resume/types";

interface ResumeUploaderProps {
  onIntelligenceReady: (data: CandidateIntelligence, rawText: string) => void;
  /**
   * Without these, /api/resume-intelligence parses the resume but never persists
   * it, so every generated question is built against an empty resume.
   */
  candidateId?: string | null;
  organizationId?: string | null;
  sessionId?: string | null;
}

export default function ResumeUploader({
  onIntelligenceReady,
  candidateId,
  organizationId,
  sessionId,
}: ResumeUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [fileName, setFileName] = useState("");

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") setIsDragging(true);
    else if (e.type === "dragleave") setIsDragging(false);
  }, []);

  const processFile = async (file: File) => {
    if (file.type !== "application/pdf") {
      setStatus("error");
      setErrorMessage("Please upload a PDF file.");
      return;
    }

    setFileName(file.name);
    setStatus("uploading");
    setErrorMessage("");

    const formData = new FormData();
    formData.append("resume", file);

    try {
      // 1. Parse PDF file to text
      const parseRes = await fetch("/api/resume", {
        method: "POST",
        body: formData,
      });

      if (!parseRes.ok) {
        const parseErr = await parseRes.json().catch(() => ({}));
        throw new Error(parseErr.error || "Failed to extract text from PDF");
      }

      const parseData = await parseRes.json();
      const rawText = parseData.text;

      // 2. Fetch structured intelligence from the text
      const res = await fetch("/api/resume-intelligence", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          text: rawText,
          candidateId: candidateId || undefined,
          organizationId: organizationId || undefined,
          sessionId: sessionId || undefined,
        }),
      });

      let data;
      try {
        data = await res.json();
      } catch (e) {
        throw new Error("API returned invalid JSON.");
      }

      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || "Failed to process resume");
      }

      setStatus("success");
      if (!candidateId || !organizationId) {
        console.warn(
          "[RESUME_NOT_PERSISTED] candidateId/organizationId missing - the resume was parsed but will not be stored, so question generation will not see it."
        );
      }
      onIntelligenceReady(data.intelligence, data.rawText);
    } catch (err: any) {
      console.error(err);
      setStatus("error");
      setErrorMessage(err.message || "An unexpected error occurred");
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  return (
    <div className="w-full">
      <div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        className={`relative w-full rounded-2xl border-2 border-dashed p-6 transition-all duration-300 flex flex-col items-center justify-center text-center
          ${isDragging 
            ? "border-accent-green bg-accent-green/10" 
            : "border-brand-fg/20 bg-brand-fg/[0.02] hover:bg-brand-fg/[0.04] dark:border-white/20 dark:bg-white/[0.02]"
          }
          ${status === "success" ? "border-green-500 bg-green-500/10" : ""}
          ${status === "error" ? "border-red-500 bg-red-500/10" : ""}
        `}
      >
        <input
          type="file"
          accept=".pdf"
          onChange={handleChange}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
          disabled={status === "uploading"}
        />
        
        <AnimatePresence mode="wait">
          {status === "idle" && (
            <motion.div
              key="idle"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              className="flex flex-col items-center pointer-events-none"
            >
              <div className="h-12 w-12 rounded-full bg-brand-fg/5 flex items-center justify-center mb-3">
                <UploadCloud className="text-brand-fg/50 w-6 h-6" />
              </div>
              <h3 className="font-bold text-brand-fg">Upload your Resume</h3>
              <p className="text-xs text-brand-fg/50 mt-1">Drag & drop your PDF, or click to browse</p>
            </motion.div>
          )}

          {status === "uploading" && (
            <motion.div
              key="uploading"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col items-center pointer-events-none"
            >
              <Loader2 className="w-10 h-10 text-accent-green animate-spin mb-3" />
              <h3 className="font-bold text-accent-green">Intelligence Engine Running...</h3>
              <p className="text-xs text-brand-fg/60 mt-1 animate-pulse">Extracting skills, validating projects...</p>
            </motion.div>
          )}

          {status === "success" && (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center pointer-events-none"
            >
              <div className="h-12 w-12 rounded-full bg-green-500/20 flex items-center justify-center mb-3">
                <CheckCircle className="text-green-500 w-6 h-6" />
              </div>
              <h3 className="font-bold text-green-500">Profile Extracted</h3>
              <p className="text-xs text-brand-fg/70 mt-1 flex items-center gap-1">
                <FileText className="w-3 h-3" /> {fileName}
              </p>
            </motion.div>
          )}

          {status === "error" && (
            <motion.div
              key="error"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center pointer-events-none"
            >
              <div className="h-12 w-12 rounded-full bg-red-500/20 flex items-center justify-center mb-3">
                <AlertCircle className="text-red-500 w-6 h-6" />
              </div>
              <h3 className="font-bold text-red-500">Analysis Failed</h3>
              <p className="text-xs text-red-400 mt-1 max-w-[200px]">{errorMessage}</p>
              <p className="text-[10px] text-brand-fg/50 mt-2 underline">Click to try again</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
