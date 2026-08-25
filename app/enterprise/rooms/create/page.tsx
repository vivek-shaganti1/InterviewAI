"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Save, ArrowLeft, Sliders, Shield, Brain, Camera, Settings, UserCircle, Briefcase, FileText, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createRoomAction } from "./actions";

export default function CreateRoomPage() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [currentStep, setCurrentStep] = useState(1);
    
    // Step 1: Job Info
    const [name, setName] = useState("");
    const [department, setDepartment] = useState("Engineering");
    const [employmentType, setEmploymentType] = useState("Full Time");
    const [experienceLevel, setExperienceLevel] = useState("Mid Level (2-4 years)");

    // Step 2: JD & Skills
    const [jobDescription, setJobDescription] = useState("");
    const [skillsText, setSkillsText] = useState("");
    const [responsibilities, setResponsibilities] = useState("");

    // Step 3: AI & Proctoring
    const [duration, setDuration] = useState(45);
    const [questions, setQuestions] = useState(5);
    const [webcamRequired, setWebcamRequired] = useState(true);
    const [codingEnabled, setCodingEnabled] = useState(true);
    const [codingDifficulty, setCodingDifficulty] = useState<"Easy" | "Medium" | "Hard" | "Mixed">("Hard");
    const [codingQuestions, setCodingQuestions] = useState(2);
    const [codingTime, setCodingTime] = useState(30);
    const [codingCategories, setCodingCategories] = useState<string[]>(["Arrays", "Backend"]);
    
    const [strictness, setStrictness] = useState(7);
    const [cheatingSensitivity, setCheatingSensitivity] = useState(8);
    const [interviewerPersona, setInterviewerPersona] = useState("startup_cto");
    const [difficulty, setDifficulty] = useState("Medium");
    const [interviewType, setInterviewType] = useState("technical");
    
    const [weights, setWeights] = useState({
        resume: 40,
        jd: 60,
        dsa: 50,
        behavioral: 30,
        systemDesign: 20
    });

    const handleCreate = async () => {
        if (!name) return alert("Please enter a job title (room name)");
        if (!jobDescription) return alert("Please enter a Job Description");
        setLoading(true);
        
        try {
            const skillsArray = skillsText
                .split(",")
                .map(s => s.trim())
                .filter(Boolean);

            const result = await createRoomAction({
                name,
                duration,
                questions,
                webcamRequired,
                codingEnabled,
                codingDifficulty,
                codingQuestions,
                codingTime,
                codingCategories,
                strictness,
                cheatingSensitivity,
                interviewerPersona,
                weights,
                jobDescription: jobDescription + (responsibilities ? `\n\nResponsibilities:\n${responsibilities}` : ''),
                experienceLevel,
                skillsRequired: skillsArray,
                interviewType,
                difficulty,
                department,
                employmentType,
            });
            
            if (result.success) {
                router.push("/enterprise/rooms");
            }
        } catch (error) {
            console.error("Failed to create room:", error);
            alert("Failed to create room. Please try again.");
            setLoading(false);
        }
    };

    const nextStep = () => {
        if (currentStep === 1 && !name) {
            alert("Please enter a job title");
            return;
        }
        if (currentStep === 2 && !jobDescription) {
            alert("Please enter a job description");
            return;
        }
        setCurrentStep(prev => Math.min(prev + 1, 4));
    };

    const prevStep = () => {
        setCurrentStep(prev => Math.max(prev - 1, 1));
    };

    const steps = [
        { id: 1, label: "Role Details", icon: Briefcase },
        { id: 2, label: "JD & Skills", icon: FileText },
        { id: 3, label: "AI Config", icon: Sliders },
        { id: 4, label: "Review", icon: CheckCircle2 }
    ];

    return (
        <div className="min-h-screen bg-brand-bg text-brand-fg p-8 font-sans pb-24">
            <div className="max-w-4xl mx-auto mt-8 space-y-8">
                
                {/* Header */}
                <div className="flex items-center gap-4 border-b border-white/5 pb-6">
                    <Link href="/enterprise/rooms" className="p-2 hover:bg-white/5 rounded-full transition">
                        <ArrowLeft size={24} />
                    </Link>
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Create Interview Room</h1>
                        <p className="text-brand-fg/60">Configure the orchestration environment for candidates.</p>
                    </div>
                </div>

                {/* Progress Indicators */}
                <div className="flex justify-between items-center bg-black/20 p-4 rounded-2xl border border-white/5">
                    {steps.map((s, idx) => {
                        const Icon = s.icon;
                        const isActive = currentStep === s.id;
                        const isCompleted = currentStep > s.id;
                        return (
                            <div key={s.id} className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                                    isActive ? 'bg-accent-green text-black shadow-[0_0_15px_rgba(0,255,135,0.4)]' : 
                                    isCompleted ? 'bg-accent-green/20 text-accent-green border border-accent-green/30' : 
                                    'bg-white/5 text-brand-fg/40'
                                }`}>
                                    <Icon size={14} />
                                </div>
                                <span className={`text-xs font-semibold hidden md:inline ${isActive ? 'text-accent-green' : 'text-brand-fg/60'}`}>{s.label}</span>
                                {idx < steps.length - 1 && <div className="h-[2px] w-8 bg-white/5 hidden md:block" />}
                            </div>
                        );
                    })}
                </div>

                <AnimatePresence mode="wait">
                    <motion.div 
                        key={currentStep}
                        initial={{ opacity: 0, x: 15 }} 
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -15 }}
                        transition={{ duration: 0.2 }}
                        className="space-y-8"
                    >
                        {/* Step 1: Role details */}
                        {currentStep === 1 && (
                            <section className="glass-panel p-8 rounded-3xl border border-white/5 space-y-6">
                                <h2 className="text-xl font-semibold flex items-center gap-2">
                                    <Briefcase className="text-accent-green" size={20}/> Step 1: Job Role Details
                                </h2>
                                
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-brand-fg/70 mb-2">Job Title / Room Name *</label>
                                        <input 
                                            type="text" 
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            placeholder="e.g. Senior Python Developer"
                                            className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-accent-green/50 text-white"
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                        <div>
                                            <label className="block text-sm font-medium text-brand-fg/70 mb-2">Department</label>
                                            <input 
                                                type="text" 
                                                value={department}
                                                onChange={(e) => setDepartment(e.target.value)}
                                                placeholder="Engineering"
                                                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-accent-green/50 text-white text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-brand-fg/70 mb-2">Employment Type</label>
                                            <select 
                                                value={employmentType} 
                                                onChange={e => setEmploymentType(e.target.value)}
                                                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-accent-green/50 text-white text-sm"
                                            >
                                                <option>Full Time</option>
                                                <option>Contract</option>
                                                <option>Internship</option>
                                                <option>Part Time</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-brand-fg/70 mb-2">Experience Level</label>
                                            <select 
                                                value={experienceLevel} 
                                                onChange={e => setExperienceLevel(e.target.value)}
                                                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-accent-green/50 text-white text-sm"
                                            >
                                                <option>Junior (0-2 years)</option>
                                                <option>Mid Level (2-4 years)</option>
                                                <option>Senior (5+ years)</option>
                                                <option>Staff / Principal (8+ years)</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* Step 2: JD & Skills */}
                        {currentStep === 2 && (
                            <section className="glass-panel p-8 rounded-3xl border border-white/5 space-y-6">
                                <h2 className="text-xl font-semibold flex items-center gap-2">
                                    <FileText className="text-accent-green" size={20}/> Step 2: Job Description & Skills
                                </h2>
                                
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-brand-fg/70 mb-2">Job Description *</label>
                                        <textarea 
                                            rows={8}
                                            value={jobDescription}
                                            onChange={(e) => setJobDescription(e.target.value)}
                                            placeholder="Paste the job description details here. This context is fed directly to the AI interviewer..."
                                            className="w-full bg-black/40 border border-white/10 rounded-xl p-4 focus:outline-none focus:border-accent-green/50 text-white font-sans text-sm resize-none"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-brand-fg/70 mb-2">Required Skills (Comma separated) *</label>
                                        <input 
                                            type="text" 
                                            value={skillsText}
                                            onChange={(e) => setSkillsText(e.target.value)}
                                            placeholder="Python, FastAPI, AWS, Docker, PostgreSQL"
                                            className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-accent-green/50 text-white text-sm"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-brand-fg/70 mb-2">Responsibilities (Optional)</label>
                                        <textarea 
                                            rows={4}
                                            value={responsibilities}
                                            onChange={(e) => setResponsibilities(e.target.value)}
                                            placeholder="Core responsibilities for the candidate..."
                                            className="w-full bg-black/40 border border-white/10 rounded-xl p-4 focus:outline-none focus:border-accent-green/50 text-white font-sans text-sm resize-none"
                                        />
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* Step 3: AI Configuration */}
                        {currentStep === 3 && (
                            <div className="space-y-8">
                                {/* Core Controls */}
                                <section className="glass-panel p-8 rounded-3xl border border-white/5 space-y-6">
                                    <h2 className="text-xl font-semibold flex items-center gap-2"><Settings className="text-accent-green" size={20}/> Step 3: AI Interviewer Configuration</h2>
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div>
                                            <label className="block text-sm font-medium text-brand-fg/70 mb-2">AI Difficulty</label>
                                            <select 
                                                value={difficulty} 
                                                onChange={e => setDifficulty(e.target.value)}
                                                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-accent-green/50 text-white text-sm"
                                            >
                                                <option>Easy</option>
                                                <option>Medium</option>
                                                <option>Hard</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-brand-fg/70 mb-2">Interview Type</label>
                                            <select 
                                                value={interviewType} 
                                                onChange={e => setInterviewType(e.target.value)}
                                                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-accent-green/50 text-white text-sm"
                                            >
                                                <option value="technical">Technical</option>
                                                <option value="behavioral">Behavioral</option>
                                                <option value="mixed">Mixed (Technical + Behavioral)</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-brand-fg/70 mb-2">Duration (minutes): {duration}</label>
                                            <input type="range" min="15" max="120" step="5" value={duration} onChange={e => setDuration(Number(e.target.value))} className="w-full accent-accent-green" />
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-brand-fg/70 mb-2">Number of Questions: {questions}</label>
                                            <input type="range" min="3" max="20" step="1" value={questions} onChange={e => setQuestions(Number(e.target.value))} className="w-full accent-accent-green" />
                                        </div>
                                    </div>
                                </section>

                                {/* Environment Controls */}
                                <section className="glass-panel p-8 rounded-3xl border border-white/5 space-y-6">
                                    <h2 className="text-xl font-semibold flex items-center gap-2"><Shield className="text-accent-green" size={20}/> Environment & Proctoring</h2>
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <label className="flex items-center gap-3 p-4 bg-black/40 rounded-xl border border-white/5 cursor-pointer hover:bg-white/5 transition">
                                            <input type="checkbox" checked={webcamRequired} onChange={e => setWebcamRequired(e.target.checked)} className="w-5 h-5 accent-accent-green rounded bg-black/50 border-white/10" />
                                            <div>
                                                <div className="font-medium flex items-center gap-2">Require Webcam <Camera size={14} className="text-brand-fg/50"/></div>
                                                <div className="text-xs text-brand-fg/50">Mandatory video + proctoring.</div>
                                            </div>
                                        </label>
                                        <label className="flex items-center gap-3 p-4 bg-black/40 rounded-xl border border-white/5 cursor-pointer hover:bg-white/5 transition">
                                            <input type="checkbox" checked={codingEnabled} onChange={e => setCodingEnabled(e.target.checked)} className="w-5 h-5 accent-accent-green rounded bg-black/50 border-white/10" />
                                            <div>
                                                <div className="font-medium flex items-center gap-2">Enable Coding Round</div>
                                                <div className="text-xs text-brand-fg/50">Triggers Monaco editor environment.</div>
                                            </div>
                                        </label>
                                    </div>
                                    
                                    {codingEnabled && (
                                        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="pt-4 border-t border-white/5 space-y-6">
                                            <h3 className="text-sm font-semibold text-accent-green flex items-center gap-2">Coding Round Configuration</h3>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <div>
                                                    <label className="block text-sm font-medium text-brand-fg/70 mb-2">Coding Difficulty</label>
                                                    <div className="flex gap-2">
                                                        {(["Easy", "Medium", "Hard", "Mixed"] as const).map(diff => (
                                                            <button 
                                                                key={diff}
                                                                type="button"
                                                                onClick={() => setCodingDifficulty(diff)}
                                                                className={`flex-1 py-2 text-xs font-semibold rounded-lg border transition ${codingDifficulty === diff ? 'bg-accent-green/20 border-accent-green text-accent-green' : 'bg-black/40 border-white/10 hover:border-white/30 text-brand-fg/60'}`}
                                                            >
                                                                {diff}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium text-brand-fg/70 mb-2">Number of Coding Questions: {codingQuestions}</label>
                                                    <input type="range" min="1" max="5" step="1" value={codingQuestions} onChange={e => setCodingQuestions(Number(e.target.value))} className="w-full accent-accent-green" />
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
                                        <div>
                                            <label className="block text-sm font-medium text-brand-fg/70 mb-2">Cheating Sensitivity: {cheatingSensitivity}/10</label>
                                            <input type="range" min="1" max="10" value={cheatingSensitivity} onChange={e => setCheatingSensitivity(Number(e.target.value))} className="w-full accent-red-500" />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-brand-fg/70 mb-2">AI Grading Strictness: {strictness}/10</label>
                                            <input type="range" min="1" max="10" value={strictness} onChange={e => setStrictness(Number(e.target.value))} className="w-full accent-amber-500" />
                                        </div>
                                    </div>
                                </section>

                                {/* Persona */}
                                <section className="glass-panel p-8 rounded-3xl border border-white/5 space-y-6">
                                    <h2 className="text-xl font-semibold flex items-center gap-2"><UserCircle className="text-accent-green" size={20}/> Interviewer Persona</h2>
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        {[
                                            { id: "faang", title: "FAANG Architect", desc: "Rigorous, highly technical, focuses on scale." },
                                            { id: "startup_cto", title: "Startup CTO", desc: "Pragmatic, focuses on MVP, speed, and real-world trade-offs." },
                                            { id: "aggressive", title: "Stress Interviewer", desc: "Adaptive pressure, aggressive follow-ups." }
                                        ].map(persona => (
                                            <label 
                                                key={persona.id}
                                                className={`relative p-5 rounded-2xl border cursor-pointer transition-all ${
                                                    interviewerPersona === persona.id 
                                                    ? 'bg-accent-green/10 border-accent-green/50 ring-1 ring-accent-green' 
                                                    : 'bg-black/40 border-white/5 hover:bg-white/5'
                                                }`}
                                            >
                                                <input 
                                                    type="radio" 
                                                    name="persona" 
                                                    value={persona.id} 
                                                    checked={interviewerPersona === persona.id}
                                                    onChange={(e) => setInterviewerPersona(e.target.value)}
                                                    className="sr-only" 
                                                />
                                                <div className="font-bold mb-1">{persona.title}</div>
                                                <div className="text-[10px] text-brand-fg/50 leading-relaxed">{persona.desc}</div>
                                            </label>
                                        ))}
                                    </div>
                                </section>
                            </div>
                        )}

                        {/* Step 4: Review and Generate Blueprint */}
                        {currentStep === 4 && (
                            <section className="glass-panel p-8 rounded-3xl border border-white/5 space-y-6">
                                <h2 className="text-xl font-semibold flex items-center gap-2">
                                    <CheckCircle2 className="text-accent-green" size={20}/> Step 4: Review & Generate Blueprint
                                </h2>
                                
                                <div className="space-y-6">
                                    <div className="p-6 bg-black/40 rounded-2xl border border-white/5 space-y-4">
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <span className="text-xs text-brand-fg/50 uppercase tracking-wider block">Job Title</span>
                                                <span className="font-bold text-white text-base">{name}</span>
                                            </div>
                                            <div>
                                                <span className="text-xs text-brand-fg/50 uppercase tracking-wider block">Experience</span>
                                                <span className="font-bold text-white text-base">{experienceLevel}</span>
                                            </div>
                                            <div>
                                                <span className="text-xs text-brand-fg/50 uppercase tracking-wider block">Department</span>
                                                <span className="font-bold text-brand-fg">{department} ({employmentType})</span>
                                            </div>
                                            <div>
                                                <span className="text-xs text-brand-fg/50 uppercase tracking-wider block">Required Skills</span>
                                                <span className="font-bold text-accent-green">{skillsText || "None specified"}</span>
                                            </div>
                                        </div>

                                        <div className="border-t border-white/5 pt-4">
                                            <span className="text-xs text-brand-fg/50 uppercase tracking-wider block mb-1">Job Description Preview</span>
                                            <p className="text-xs text-brand-fg/70 line-clamp-3 bg-black/20 p-3 rounded-lg border border-white/5">{jobDescription}</p>
                                        </div>

                                        <div className="border-t border-white/5 pt-4 grid grid-cols-2 gap-4 text-sm">
                                            <div>
                                                <span className="text-xs text-brand-fg/50 uppercase block">Interview Profile</span>
                                                <span>{interviewType.toUpperCase()} ({difficulty})</span>
                                            </div>
                                            <div>
                                                <span className="text-xs text-brand-fg/50 uppercase block">Coding Round</span>
                                                <span>{codingEnabled ? `Enabled (${codingDifficulty})` : "Disabled"}</span>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    <div className="p-4 bg-accent-green/10 border border-accent-green/20 rounded-2xl text-xs text-accent-green">
                                        💡 Creating this room will generate a structured AI Interview Blueprint matching this job profile. 
                                        Candidates will automatically inherit these settings without needing to supply details themselves.
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* Action Buttons */}
                        <div className="flex justify-between items-center pt-4">
                            <button
                                type="button"
                                onClick={prevStep}
                                disabled={currentStep === 1 || loading}
                                className="px-6 py-3 rounded-full border border-white/10 hover:bg-white/5 transition font-medium disabled:opacity-30 disabled:pointer-events-none"
                            >
                                Back
                            </button>
                            
                            {currentStep < 4 ? (
                                <button
                                    type="button"
                                    onClick={nextStep}
                                    className="px-8 py-3 bg-accent-green text-black font-semibold rounded-full hover:bg-accent-green/90 transition shadow-[0_0_20px_rgba(34,197,94,0.3)]"
                                >
                                    Continue
                                </button>
                            ) : (
                                <button 
                                    onClick={handleCreate}
                                    disabled={loading}
                                    className="px-8 py-3 bg-accent-green text-black font-semibold rounded-full hover:bg-accent-green/90 transition shadow-[0_0_20px_rgba(34,197,94,0.3)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                                >
                                    {loading ? <div className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin"/> : <Save size={20}/>}
                                    {loading ? "Generating Blueprint..." : "Create Room"}
                                </button>
                            )}
                        </div>
                    </motion.div>
                </AnimatePresence>
            </div>
        </div>
    );
}
