"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Building, User, FileText, CheckCircle, ArrowRight, Sparkles } from "lucide-react";
import Navbar from "@/components/ui/Navbar";
import BackgroundEffects from "@/components/ui/BackgroundEffects";
import { useRouter } from "next/navigation";
import { completeOnboardingAction } from "./actions";

type Step = "org" | "profile" | "role" | "complete";

export default function OnboardingPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState<Step>("org");
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Form State
  const [orgName, setOrgName] = useState("");
  const [recruiterName, setRecruiterName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [jd, setJd] = useState("");

  const nextStep = (step: Step) => setCurrentStep(step);

  return (
    <main className="relative min-h-screen bg-brand-bg text-brand-fg overflow-hidden flex flex-col">
      <BackgroundEffects />
      <Navbar />

      <div className="flex-1 flex flex-col items-center justify-center relative z-10 px-6 py-20">
        
        {/* Onboarding Progress Container */}
        <div className="w-full max-w-2xl">
          
          <div className="mb-12 flex justify-between items-center px-4 relative">
            <div className="absolute top-1/2 left-0 w-full h-0.5 bg-brand-fg/5 -z-10 -translate-y-1/2 rounded-full" />
            <div 
              className="absolute top-1/2 left-0 h-0.5 bg-accent-green -z-10 -translate-y-1/2 rounded-full transition-all duration-500" 
              style={{ width: currentStep === "org" ? "0%" : currentStep === "profile" ? "33%" : currentStep === "role" ? "66%" : "100%" }} 
            />

            {/* Step Indicators */}
            <StepIndicator active={currentStep === "org" || currentStep === "profile" || currentStep === "role" || currentStep === "complete"} icon={Building} label="Organization" />
            <StepIndicator active={currentStep === "profile" || currentStep === "role" || currentStep === "complete"} icon={User} label="Profile" />
            <StepIndicator active={currentStep === "role" || currentStep === "complete"} icon={FileText} label="First Role" />
            <StepIndicator active={currentStep === "complete"} icon={CheckCircle} label="Ready" />
          </div>

          <motion.div 
            className="glass-panel p-8 md:p-12 rounded-[32px] border border-brand-fg/5 dark:border-white/5 shadow-2xl relative overflow-hidden bg-brand-bg/80"
          >
            <AnimatePresence mode="wait">
              {currentStep === "org" && (
                <StepWrapper key="org">
                  <h2 className="text-2xl md:text-3xl font-black mb-2">Create your Organization</h2>
                  <p className="text-brand-fg/60 mb-8 text-sm md:text-base">Set up your company workspace to collaborate with your hiring team.</p>
                  
                  <div className="space-y-6">
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-brand-fg/50 ml-1 mb-2 block">Organization Name</label>
                      <input 
                        type="text" 
                        value={orgName}
                        onChange={e => setOrgName(e.target.value)}
                        placeholder="e.g. Acme Corp" 
                        className="w-full bg-brand-fg/[0.03] dark:bg-white/[0.02] border border-brand-fg/10 rounded-2xl py-4 pl-4 pr-4 text-brand-fg focus:outline-none focus:border-accent-green/50 transition-all"
                      />
                    </div>
                    <PrimaryButton onClick={() => nextStep("profile")} disabled={!orgName}>Continue</PrimaryButton>
                  </div>
                </StepWrapper>
              )}

              {currentStep === "profile" && (
                <StepWrapper key="profile">
                  <h2 className="text-2xl md:text-3xl font-black mb-2">Recruiter Profile</h2>
                  <p className="text-brand-fg/60 mb-8 text-sm md:text-base">How should candidates see you on the platform?</p>
                  
                  <div className="space-y-6">
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-brand-fg/50 ml-1 mb-2 block">Your Full Name</label>
                      <input 
                        type="text" 
                        value={recruiterName}
                        onChange={e => setRecruiterName(e.target.value)}
                        placeholder="e.g. Jane Doe" 
                        className="w-full bg-brand-fg/[0.03] dark:bg-white/[0.02] border border-brand-fg/10 rounded-2xl py-4 pl-4 pr-4 text-brand-fg focus:outline-none focus:border-accent-green/50 transition-all"
                      />
                    </div>
                    <div className="flex gap-4">
                      <SecondaryButton onClick={() => nextStep("org")}>Back</SecondaryButton>
                      <PrimaryButton onClick={() => nextStep("role")} disabled={!recruiterName}>Continue</PrimaryButton>
                    </div>
                  </div>
                </StepWrapper>
              )}

              {currentStep === "role" && (
                <StepWrapper key="role">
                  <h2 className="text-2xl md:text-3xl font-black mb-2">Draft Your First Role</h2>
                  <p className="text-brand-fg/60 mb-8 text-sm md:text-base">Provide a Job Description to configure the AI Agents.</p>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-brand-fg/50 ml-1 mb-2 block">Role Title</label>
                      <input 
                        type="text" 
                        value={roleTitle}
                        onChange={e => setRoleTitle(e.target.value)}
                        placeholder="e.g. Senior React Developer" 
                        className="w-full bg-brand-fg/[0.03] dark:bg-white/[0.02] border border-brand-fg/10 rounded-xl py-3 pl-4 pr-4 text-brand-fg focus:outline-none focus:border-accent-green/50 transition-all text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-brand-fg/50 ml-1 mb-2 block">Job Description</label>
                      <textarea 
                        value={jd}
                        onChange={e => setJd(e.target.value)}
                        placeholder="Paste the job description here..." 
                        rows={4}
                        className="w-full bg-brand-fg/[0.03] dark:bg-white/[0.02] border border-brand-fg/10 rounded-xl py-3 pl-4 pr-4 text-brand-fg focus:outline-none focus:border-accent-green/50 transition-all resize-none text-sm"
                      />
                    </div>
                    <div className="flex gap-4 pt-2">
                      <SecondaryButton onClick={() => nextStep("profile")}>Back</SecondaryButton>
                      <PrimaryButton onClick={async () => {
                        setLoading(true);
                        setSubmitError(null);
                        try {
                          const fd = new FormData();
                          fd.append("orgName", orgName);
                          fd.append("recruiterName", recruiterName);
                          fd.append("roleTitle", roleTitle);
                          fd.append("jd", jd);
                          await completeOnboardingAction(fd);
                          nextStep("complete");
                        } catch (e: any) {
                          // The action ends in redirect(), which throws a control-flow
                          // error that must propagate rather than be shown as a failure.
                          if (e?.digest?.startsWith?.("NEXT_REDIRECT")) throw e;
                          console.error(e);
                          // Onboarding failures used to vanish into console.error,
                          // leaving the user stuck on this screen with no explanation.
                          setSubmitError(e?.message || "Setup failed. Please try again.");
                        } finally {
                          setLoading(false);
                        }
                      }} disabled={!roleTitle || !jd || loading}>{loading ? "Initializing..." : "Initialize AI Models"}</PrimaryButton>
                    </div>
                    {submitError && (
                      <div className="mt-3 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-400">
                        {submitError}
                      </div>
                    )}
                  </div>
                </StepWrapper>
              )}

              {currentStep === "complete" && (
                <StepWrapper key="complete">
                  <div className="flex flex-col items-center justify-center text-center py-6">
                    <div className="w-20 h-20 rounded-full bg-accent-green/20 flex items-center justify-center mb-8 border border-accent-green/30 animate-pulse">
                      <Sparkles className="text-accent-green w-10 h-10" />
                    </div>
                    <h2 className="text-3xl font-black mb-3">Agents Initialized</h2>
                    <p className="text-brand-fg/60 mb-10 max-w-sm">
                      Your Multi-Agent Hiring Panel is ready to interview for the <span className="font-bold text-brand-fg">{roleTitle}</span> role.
                    </p>
                    <button
                      onClick={() => router.push("/enterprise/dashboard")}
                      className="w-full max-w-sm group relative flex items-center justify-center gap-2 rounded-2xl bg-brand-fg text-brand-bg px-6 py-4 text-sm font-bold shadow-[0_10px_20px_-10px_rgba(9,14,24,0.3)] hover:shadow-[0_0_25px_rgba(0,255,135,0.3)] transition-all duration-300"
                    >
                      <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-accent-green via-accent-emerald to-accent-green bg-[size:200%] opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-2xl -z-10" />
                      <span className="group-hover:text-white transition-colors">Enter Dashboard</span>
                      <ArrowRight size={16} className="group-hover:text-white transition-colors" />
                    </button>
                  </div>
                </StepWrapper>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </main>
  );
}

function StepIndicator({ active, icon: Icon, label }: { active: boolean, icon: any, label: string }) {
  return (
    <div className="flex flex-col items-center gap-2 bg-brand-bg relative z-10 px-2">
      <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-500 ${active ? "border-accent-green bg-accent-green/10 text-accent-green" : "border-brand-fg/10 bg-brand-bg text-brand-fg/30"}`}>
        <Icon size={16} />
      </div>
      <span className={`text-[10px] font-bold uppercase tracking-widest transition-colors duration-500 hidden sm:block ${active ? "text-accent-green" : "text-brand-fg/30"}`}>{label}</span>
    </div>
  );
}

function StepWrapper({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.4, ease: "anticipate" }}
    >
      {children}
    </motion.div>
  );
}

function PrimaryButton({ children, onClick, disabled }: { children: React.ReactNode, onClick: () => void, disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="w-full rounded-xl bg-brand-fg text-brand-bg py-3.5 text-sm font-bold shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
    >
      {children}
    </button>
  );
}

function SecondaryButton({ children, onClick }: { children: React.ReactNode, onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-1/3 rounded-xl bg-brand-fg/5 border border-brand-fg/10 text-brand-fg py-3.5 text-sm font-bold hover:bg-brand-fg/10 transition-all"
    >
      {children}
    </button>
  );
}
