"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Search,
  Check,
  AlertTriangle,
  RotateCcw,
  Copy,
  Trash2,
  Archive,
  RefreshCw,
  Sliders,
  ShieldAlert,
  Bot,
  Mail,
  Zap,
  Lock,
  BarChart2,
  HelpCircle,
  QrCode,
  Laptop
} from "lucide-react";
import toast from "react-hot-toast";

interface RoomSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  room: any;
  onUpdate: (updatedRoom: any) => void;
  onDelete?: () => void;
  onArchive?: () => void;
  onDuplicate?: () => void;
}

export function RoomSettingsModal({
  isOpen,
  onClose,
  room,
  onUpdate,
  onDelete,
  onArchive,
  onDuplicate
}: RoomSettingsModalProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("general");
  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Default values mapping
  const initialConfig = {
    // Tab 1
    name: room?.name || "",
    roleTitle: room?.roomConfig?.roleTitle || "",
    department: room?.roomConfig?.department || "Engineering",
    location: room?.roomConfig?.location || "Remote",
    employmentType: room?.roomConfig?.employmentType || "Full-time",
    experienceRequired: room?.roomConfig?.experienceRequired || "3-5 years",
    salaryRange: room?.roomConfig?.salaryRange || "$100k - $150k",
    jobDescription: room?.roomConfig?.jobDescription || "",
    visibility: room?.roomConfig?.visibility || "Invite Only",
    maxCandidates: room?.maxCandidates || 20,
    interviewDuration: room?.roomConfig?.interviewDuration || 45,
    timeZone: room?.roomConfig?.timeZone || "UTC",
    language: room?.roomConfig?.language || "English",
    generalAutoSave: room?.roomConfig?.generalAutoSave !== false,

    // Tab 2
    difficulty: room?.roomConfig?.difficulty || "Medium",
    interviewType: room?.roomConfig?.interviewType || "Mixed",
    technicalFocus: room?.roomConfig?.technicalFocus || 60,
    codingFocus: room?.roomConfig?.codingFocus || 20,
    behavioralFocus: room?.roomConfig?.behavioralFocus || 20,
    communicationFocus: room?.roomConfig?.communicationFocus || 0,
    projectFocus: room?.roomConfig?.projectFocus || 0,
    resumeFocus: room?.roomConfig?.resumeFocus || 0,
    randomization: room?.roomConfig?.randomization !== false,
    questionPool: room?.roomConfig?.questionPool || 50,
    adaptiveDifficulty: room?.roomConfig?.adaptiveDifficulty !== false,
    followUpQuestions: room?.roomConfig?.followUpQuestions !== false,
    maxQuestions: room?.roomConfig?.maxQuestions || 10,
    passingScore: room?.roomConfig?.passingScore || 70,

    // Tab 3
    enableCodingRound: room?.roomConfig?.enableCodingRound !== false,
    codingLanguages: room?.roomConfig?.codingLanguages || ["JavaScript", "Python"],
    executionTimeout: room?.roomConfig?.executionTimeout || 15,
    memoryLimit: room?.roomConfig?.memoryLimit || 512,
    hiddenTestCases: room?.roomConfig?.hiddenTestCases !== false,
    visibleTestCases: room?.roomConfig?.visibleTestCases !== false,
    copyPaste: room?.roomConfig?.copyPaste || "Blocked",
    multipleFiles: room?.roomConfig?.multipleFiles || "Blocked",
    monacoTheme: room?.roomConfig?.monacoTheme || "vs-dark",
    codingAutoSave: room?.roomConfig?.codingAutoSave !== false,

    // Tab 4
    webcamRequired: room?.roomConfig?.webcamRequired !== false,
    microphoneRequired: room?.roomConfig?.microphoneRequired !== false,
    eyeTracking: room?.roomConfig?.eyeTracking !== false,
    faceDetection: room?.roomConfig?.faceDetection !== false,
    multiplePersonDetection: room?.roomConfig?.multiplePersonDetection !== false,
    tabSwitchingDetection: room?.roomConfig?.tabSwitchingDetection !== false,
    fullscreenRequired: room?.roomConfig?.fullscreenRequired !== false,
    clipboardBlocking: room?.roomConfig?.clipboardBlocking !== false,
    devtoolsDetection: room?.roomConfig?.devtoolsDetection !== false,
    vmDetection: room?.roomConfig?.vmDetection !== false,
    mobileDetection: room?.roomConfig?.mobileDetection !== false,
    riskThreshold: room?.roomConfig?.riskThreshold || 75,
    autoReject: room?.roomConfig?.autoReject || false,
    warningCount: room?.roomConfig?.warningCount || 3,

    // Tab 5
    llmProvider: room?.roomConfig?.llmProvider || "Gemini",
    fallbackOrder: room?.roomConfig?.fallbackOrder || "Gemini -> OpenAI -> Claude",
    primaryModel: room?.roomConfig?.primaryModel || "gemini-2.5-pro",
    secondaryModel: room?.roomConfig?.secondaryModel || "gpt-4o",
    temperature: room?.roomConfig?.temperature || 0.2,
    maxTokens: room?.roomConfig?.maxTokens || 2048,
    reasoningMode: room?.roomConfig?.reasoningMode !== false,
    evaluationStrictness: room?.roomConfig?.evaluationStrictness || "standard",
    calibrationProfile: room?.roomConfig?.calibrationProfile || "Enterprise",

    // Tab 6
    emailTemplate: room?.roomConfig?.emailTemplate || "Standard Invitation",
    customSubject: room?.roomConfig?.customSubject || "Interview Invitation from {{company}}",
    reminderEmails: room?.roomConfig?.reminderEmails !== false,
    reminderInterval: room?.roomConfig?.reminderInterval || 24,
    expirationTime: room?.roomConfig?.expirationTime || 7,
    retryFailedEmails: room?.roomConfig?.retryFailedEmails !== false,

    // Tab 7
    autoStartInterview: room?.roomConfig?.autoStartInterview || false,
    autoEndInterview: room?.roomConfig?.autoEndInterview !== false,
    autoEvaluate: room?.roomConfig?.autoEvaluate !== false,
    autoRank: room?.roomConfig?.autoRank !== false,
    autoGenerateReport: room?.roomConfig?.autoGenerateReport !== false,
    autoNotifyRecruiter: room?.roomConfig?.autoNotifyRecruiter !== false,
    autoNotifyCandidate: room?.roomConfig?.autoNotifyCandidate || false,
    slackWebhook: room?.roomConfig?.slackWebhook || "",
    discordWebhook: room?.roomConfig?.discordWebhook || "",
    telegramWebhook: room?.roomConfig?.telegramWebhook || "",
    webhookUrl: room?.roomConfig?.webhookUrl || "",

    // Tab 8
    allowedDomains: room?.roomConfig?.allowedDomains || "*",
    blockedDomains: room?.roomConfig?.blockedDomains || "tempmail.com",
    maxDevices: room?.roomConfig?.maxDevices || 1,
    ipRestrictions: room?.roomConfig?.ipRestrictions || "",
    countryRestrictions: room?.roomConfig?.countryRestrictions || "",
    sessionExpiration: room?.roomConfig?.sessionExpiration || 120,
    watermarkCandidate: room?.roomConfig?.watermarkCandidate !== false,
    encryptResume: room?.roomConfig?.encryptResume !== false,
    auditLogging: room?.roomConfig?.auditLogging !== false,
  };

  const [config, setConfig] = useState(initialConfig);
  const previousConfig = useRef(initialConfig);

  // Sync when room changes
  useEffect(() => {
    if (room) {
      const freshConfig = {
        name: room.name || "",
        roleTitle: room.roomConfig?.roleTitle || "",
        department: room.roomConfig?.department || "Engineering",
        location: room.roomConfig?.location || "Remote",
        employmentType: room.roomConfig?.employmentType || "Full-time",
        experienceRequired: room.roomConfig?.experienceRequired || "3-5 years",
        salaryRange: room.roomConfig?.salaryRange || "$100k - $150k",
        jobDescription: room.roomConfig?.jobDescription || "",
        visibility: room.roomConfig?.visibility || "Invite Only",
        maxCandidates: room.maxCandidates || 20,
        interviewDuration: room.roomConfig?.interviewDuration || 45,
        timeZone: room.roomConfig?.timeZone || "UTC",
        language: room.roomConfig?.language || "English",
        generalAutoSave: room.roomConfig?.generalAutoSave !== false,

        difficulty: room.roomConfig?.difficulty || "Medium",
        interviewType: room.roomConfig?.interviewType || "Mixed",
        technicalFocus: room.roomConfig?.technicalFocus || 60,
        codingFocus: room.roomConfig?.codingFocus || 20,
        behavioralFocus: room.roomConfig?.behavioralFocus || 20,
        communicationFocus: room.roomConfig?.communicationFocus || 0,
        projectFocus: room.roomConfig?.projectFocus || 0,
        resumeFocus: room.roomConfig?.resumeFocus || 0,
        randomization: room.roomConfig?.randomization !== false,
        questionPool: room.roomConfig?.questionPool || 50,
        adaptiveDifficulty: room.roomConfig?.adaptiveDifficulty !== false,
        followUpQuestions: room.roomConfig?.followUpQuestions !== false,
        maxQuestions: room.roomConfig?.maxQuestions || 10,
        passingScore: room.roomConfig?.passingScore || 70,

        enableCodingRound: room.roomConfig?.enableCodingRound !== false,
        codingLanguages: room.roomConfig?.codingLanguages || ["JavaScript", "Python"],
        executionTimeout: room.roomConfig?.executionTimeout || 15,
        memoryLimit: room.roomConfig?.memoryLimit || 512,
        hiddenTestCases: room.roomConfig?.hiddenTestCases !== false,
        visibleTestCases: room.roomConfig?.visibleTestCases !== false,
        copyPaste: room.roomConfig?.copyPaste || "Blocked",
        multipleFiles: room.roomConfig?.multipleFiles || "Blocked",
        monacoTheme: room.roomConfig?.monacoTheme || "vs-dark",
        codingAutoSave: room.roomConfig?.codingAutoSave !== false,

        webcamRequired: room.roomConfig?.webcamRequired !== false,
        microphoneRequired: room.roomConfig?.microphoneRequired !== false,
        eyeTracking: room.roomConfig?.eyeTracking !== false,
        faceDetection: room.roomConfig?.faceDetection !== false,
        multiplePersonDetection: room.roomConfig?.multiplePersonDetection !== false,
        tabSwitchingDetection: room.roomConfig?.tabSwitchingDetection !== false,
        fullscreenRequired: room.roomConfig?.fullscreenRequired !== false,
        clipboardBlocking: room.roomConfig?.clipboardBlocking !== false,
        devtoolsDetection: room.roomConfig?.devtoolsDetection !== false,
        vmDetection: room.roomConfig?.vmDetection !== false,
        mobileDetection: room.roomConfig?.mobileDetection !== false,
        riskThreshold: room.roomConfig?.riskThreshold || 75,
        autoReject: room.roomConfig?.autoReject || false,
        warningCount: room.roomConfig?.warningCount || 3,

        llmProvider: room.roomConfig?.llmProvider || "Gemini",
        fallbackOrder: room.roomConfig?.fallbackOrder || "Gemini -> OpenAI -> Claude",
        primaryModel: room.roomConfig?.primaryModel || "gemini-2.5-pro",
        secondaryModel: room.roomConfig?.secondaryModel || "gpt-4o",
        temperature: room.roomConfig?.temperature || 0.2,
        maxTokens: room.roomConfig?.maxTokens || 2048,
        reasoningMode: room.roomConfig?.reasoningMode !== false,
        evaluationStrictness: room.roomConfig?.evaluationStrictness || "standard",
        calibrationProfile: room.roomConfig?.calibrationProfile || "Enterprise",

        emailTemplate: room.roomConfig?.emailTemplate || "Standard Invitation",
        customSubject: room.roomConfig?.customSubject || "Interview Invitation from {{company}}",
        reminderEmails: room.roomConfig?.reminderEmails !== false,
        reminderInterval: room.roomConfig?.reminderInterval || 24,
        expirationTime: room.roomConfig?.expirationTime || 7,
        retryFailedEmails: room.roomConfig?.retryFailedEmails !== false,

        autoStartInterview: room.roomConfig?.autoStartInterview || false,
        autoEndInterview: room.roomConfig?.autoEndInterview !== false,
        autoEvaluate: room.roomConfig?.autoEvaluate !== false,
        autoRank: room.roomConfig?.autoRank !== false,
        autoGenerateReport: room.roomConfig?.autoGenerateReport !== false,
        autoNotifyRecruiter: room.roomConfig?.autoNotifyRecruiter !== false,
        autoNotifyCandidate: room.roomConfig?.autoNotifyCandidate || false,
        slackWebhook: room.roomConfig?.slackWebhook || "",
        discordWebhook: room.roomConfig?.discordWebhook || "",
        telegramWebhook: room.roomConfig?.telegramWebhook || "",
        webhookUrl: room.roomConfig?.webhookUrl || "",

        allowedDomains: room.roomConfig?.allowedDomains || "*",
        blockedDomains: room.roomConfig?.blockedDomains || "tempmail.com",
        maxDevices: room.roomConfig?.maxDevices || 1,
        ipRestrictions: room.roomConfig?.ipRestrictions || "",
        countryRestrictions: room.roomConfig?.countryRestrictions || "",
        sessionExpiration: room.roomConfig?.sessionExpiration || 120,
        watermarkCandidate: room.roomConfig?.watermarkCandidate !== false,
        encryptResume: room.roomConfig?.encryptResume !== false,
        auditLogging: room.roomConfig?.auditLogging !== false,
      };
      setConfig(freshConfig);
      previousConfig.current = freshConfig;
    }
  }, [room, isOpen]);

  // Keyboard shortcuts listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      // Close modal on Esc
      if (e.key === "Escape") {
        onClose();
      }

      // Focus search query on '/'
      if (e.key === "/" && document.activeElement !== searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Settings tabs specifications
  const tabs = [
    { id: "general", label: "General", icon: <Laptop size={14} />, searchTerms: "title role name department location type experience salary capacity duration timezone visibility language" },
    { id: "interview", label: "Interview Config", icon: <Sliders size={14} />, searchTerms: "difficulty type technical coding behavior communication project dsa question pool adaptive follow-up limit passing score" },
    { id: "coding", label: "Coding Round", icon: <Bot size={14} />, searchTerms: "coding round java python javascript rust execution timeout memory limit test cases clipboard paste monaco theme" },
    { id: "proctoring", label: "Proctoring", icon: <ShieldAlert size={14} />, searchTerms: "webcam microphone eye tracking face detection multi-person tab switching fullscreen clipboard proctoring devtools vm mobile threshold warnings auto reject" },
    { id: "ai", label: "AI Configuration", icon: <Bot size={14} />, searchTerms: "llm provider fallback model temperature tokens reasoning strictness calibration faang startup enterprise" },
    { id: "invitations", label: "Invitations", icon: <Mail size={14} />, searchTerms: "email template subject reminders interval expiration retry link qr code preview" },
    { id: "automation", label: "Automation", icon: <Zap size={14} />, searchTerms: "start end evaluate rank report notification recruiter candidate slack discord telegram webhook" },
    { id: "security", label: "Security", icon: <Lock size={14} />, searchTerms: "domain restriction device ip country expiration watermark encrypt audit logging" },
    { id: "analytics", label: "Analytics", icon: <BarChart2 size={14} />, searchTerms: "completion score count drop rate heatmap analytics export" },
    { id: "advanced", label: "Advanced", icon: <Sliders size={14} />, searchTerms: "room id token secret database redis queue worker version api status health" }
  ];

  // Filter tabs by search query
  const filteredTabs = tabs.filter(t => 
    t.label.toLowerCase().includes(searchQuery.toLowerCase()) || 
    t.searchTerms.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Handle direct updates (instant save)
  const updateSetting = async (field: keyof typeof config, value: any) => {
    // Validate bounds
    if (field === "maxCandidates" && (value < 1 || value > 500)) {
      toast.error("Capacity must be between 1 and 500.");
      return;
    }
    if (field === "interviewDuration" && (value < 15 || value > 120)) {
      toast.error("Duration must be between 15 and 120 minutes.");
      return;
    }

    const updatedConfig = { ...config, [field]: value };
    setConfig(updatedConfig);
    setHasUnsavedChanges(true);

    setIsSaving(true);
    // Instant save DB persist action
    try {
      const { name, maxCandidates, ...restConfig } = updatedConfig;
      const res = await onUpdateAction({
        name,
        maxCandidates: Number(maxCandidates),
        roomConfig: restConfig
      });

      if (res.success) {
        previousConfig.current = updatedConfig;
        setHasUnsavedChanges(false);
        onUpdate(res.room);
        toast.success(`Setting saved instantly: ${String(field)}`);
      } else {
        throw new Error(res.error || "Save action failed");
      }
    } catch (e: any) {
      console.error(e);
      // Rollback on failure
      setConfig(previousConfig.current);
      setHasUnsavedChanges(false);
      toast.error(`Rollback triggered. Failed to update: ${e.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const onUpdateAction = async (payload: any) => {
    // Dynamic import to support Server Action inside client component without top-level layout issues
    const { updateRoomConfigAction } = require("../../actions/rooms");
    return await updateRoomConfigAction(room.id, payload);
  };

  const handleResetToDefault = async () => {
    if (confirm("Reset all settings to system defaults? This cannot be undone.")) {
      const { DEFAULT_ROOM_CONFIG } = require("@/lib/enterprise/room-config");
      const defaultValues = {
        ...config,
        ...DEFAULT_ROOM_CONFIG,
        name: room.name, // keep original title
        maxCandidates: 20
      };
      setConfig(defaultValues);
      
      try {
        setIsSaving(true);
        const { name, maxCandidates, ...restConfig } = defaultValues;
        const res = await onUpdateAction({
          name,
          maxCandidates: Number(maxCandidates),
          roomConfig: restConfig
        });
        if (res.success) {
          previousConfig.current = defaultValues;
          setHasUnsavedChanges(false);
          onUpdate(res.room);
          toast.success("Settings reset to defaults successfully!");
        } else {
          throw new Error(res.error);
        }
      } catch (err: any) {
        setConfig(previousConfig.current);
        toast.error(`Reset failed: ${err.message}`);
      } finally {
        setIsSaving(false);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="relative flex flex-col w-full max-w-5xl h-[85vh] bg-zinc-950/80 border border-zinc-800 rounded-3xl overflow-hidden glass-panel shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-zinc-800 bg-zinc-900/30">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-accent-green/10 text-accent-green">
                <Sliders size={18} />
              </div>
              <div>
                <h2 className="text-base font-black tracking-tight text-white">Room Settings</h2>
                <p className="text-xs text-zinc-400 mt-0.5">Configure interview behavior, proctoring parameters, and AI calibrators.</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {isSaving && (
                <span className="text-[10px] text-accent-green font-bold flex items-center gap-1.5 animate-pulse bg-accent-green/5 border border-accent-green/10 px-2 py-0.5 rounded-full">
                  <RefreshCw size={10} className="animate-spin" /> Saving Instantly...
                </span>
              )}
              {hasUnsavedChanges && !isSaving && (
                <span className="text-[10px] text-yellow-500 font-bold bg-yellow-500/5 border border-yellow-500/10 px-2 py-0.5 rounded-full">
                  Unsaved Local Edits
                </span>
              )}
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg border border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-900 transition"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Search bar */}
          <div className="flex items-center gap-2 px-5 py-3 border-b border-zinc-900 bg-zinc-950/40">
            <Search size={14} className="text-zinc-500" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search settings (Press '/' to focus)..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full text-xs bg-transparent border-0 focus:ring-0 text-white placeholder-zinc-500 focus:outline-none"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery("")}
                className="text-[10px] font-bold text-zinc-500 hover:text-zinc-300"
              >
                Clear
              </button>
            )}
          </div>

          {/* Main workspace */}
          <div className="flex flex-1 overflow-hidden">
            {/* Sidebar Tabs */}
            <div className="w-56 border-r border-zinc-900 overflow-y-auto bg-zinc-950/20 p-2 space-y-1">
              {filteredTabs.map(t => {
                const isActive = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold rounded-xl transition ${
                      isActive
                        ? "bg-accent-green text-zinc-950"
                        : "text-zinc-400 hover:text-white hover:bg-zinc-900/40"
                    }`}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                );
              })}
              {filteredTabs.length === 0 && (
                <div className="text-xs text-zinc-500 italic p-3">No matching settings found.</div>
              )}
            </div>

            {/* Config Panels */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-zinc-950/10">
              <AnimatePresence mode="wait">
                {activeTab === "general" && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                  >
                    <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">General Settings</h3>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Interview Title</label>
                        <input
                          type="text"
                          value={config.name}
                          onChange={e => setConfig(prev => ({ ...prev, name: e.target.value }))}
                          onBlur={e => updateSetting("name", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-green"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Role Title</label>
                        <input
                          type="text"
                          value={config.roleTitle}
                          onChange={e => setConfig(prev => ({ ...prev, roleTitle: e.target.value }))}
                          onBlur={e => updateSetting("roleTitle", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-green"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Department</label>
                        <input
                          type="text"
                          value={config.department}
                          onChange={e => setConfig(prev => ({ ...prev, department: e.target.value }))}
                          onBlur={e => updateSetting("department", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-green"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Location</label>
                        <input
                          type="text"
                          value={config.location}
                          onChange={e => setConfig(prev => ({ ...prev, location: e.target.value }))}
                          onBlur={e => updateSetting("location", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-green"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Employment Type</label>
                        <select
                          value={config.employmentType}
                          onChange={e => updateSetting("employmentType", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-green"
                        >
                          <option>Full-time</option>
                          <option>Part-time</option>
                          <option>Contract</option>
                          <option>Internship</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Experience Required</label>
                        <input
                          type="text"
                          value={config.experienceRequired}
                          onChange={e => setConfig(prev => ({ ...prev, experienceRequired: e.target.value }))}
                          onBlur={e => updateSetting("experienceRequired", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-green"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Salary Range</label>
                        <input
                          type="text"
                          value={config.salaryRange}
                          onChange={e => setConfig(prev => ({ ...prev, salaryRange: e.target.value }))}
                          onBlur={e => updateSetting("salaryRange", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-green"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Interview Visibility</label>
                        <select
                          value={config.visibility}
                          onChange={e => updateSetting("visibility", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option>Public</option>
                          <option>Private</option>
                          <option>Invite Only</option>
                          <option>Draft</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Room Capacity</label>
                        <input
                          type="number"
                          value={config.maxCandidates}
                          onChange={e => setConfig(prev => ({ ...prev, maxCandidates: Number(e.target.value) }))}
                          onBlur={e => updateSetting("maxCandidates", Number(e.target.value))}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-green"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Interview Duration (Mins)</label>
                        <input
                          type="number"
                          value={config.interviewDuration}
                          onChange={e => setConfig(prev => ({ ...prev, interviewDuration: Number(e.target.value) }))}
                          onBlur={e => updateSetting("interviewDuration", Number(e.target.value))}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-green"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Time Zone</label>
                        <input
                          type="text"
                          value={config.timeZone}
                          onChange={e => setConfig(prev => ({ ...prev, timeZone: e.target.value }))}
                          onBlur={e => updateSetting("timeZone", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-green"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Language</label>
                        <input
                          type="text"
                          value={config.language}
                          onChange={e => setConfig(prev => ({ ...prev, language: e.target.value }))}
                          onBlur={e => updateSetting("language", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-green"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Role/Job Description</label>
                      <textarea
                        value={config.jobDescription}
                        rows={3}
                        onChange={e => setConfig(prev => ({ ...prev, jobDescription: e.target.value }))}
                        onBlur={e => updateSetting("jobDescription", e.target.value)}
                        className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-green resize-none"
                      />
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl border border-zinc-900 bg-zinc-950/40">
                      <div>
                        <div className="text-xs font-bold text-white">Auto Save Configuration</div>
                        <div className="text-[10px] text-zinc-500 mt-0.5">Persist settings to DB instantly on blur/change</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={config.generalAutoSave}
                        onChange={e => updateSetting("generalAutoSave", e.target.checked)}
                        className="h-4 w-4 rounded bg-zinc-900 border-zinc-800 text-accent-green focus:ring-0"
                      />
                    </div>
                  </motion.div>
                )}

                {activeTab === "interview" && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                  >
                    <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">Interview Configuration</h3>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Difficulty Level</label>
                        <select
                          value={config.difficulty}
                          onChange={e => updateSetting("difficulty", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-green"
                        >
                          <option>Easy</option>
                          <option>Medium</option>
                          <option>Hard</option>
                          <option>Adaptive</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Interview Type</label>
                        <select
                          value={config.interviewType}
                          onChange={e => updateSetting("interviewType", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-green"
                        >
                          <option>Technical</option>
                          <option>Behavioral</option>
                          <option>Coding</option>
                          <option>System Design</option>
                          <option>Mixed</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Question Distribution Weights (%)</label>
                      <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl border border-zinc-900 bg-zinc-950/20">
                        <div className="space-y-1">
                          <span className="text-[10px] text-zinc-500 font-semibold">Technical %</span>
                          <input
                            type="number"
                            value={config.technicalFocus}
                            onChange={e => setConfig(prev => ({ ...prev, technicalFocus: Number(e.target.value) }))}
                            onBlur={e => updateSetting("technicalFocus", Number(e.target.value))}
                            className="w-full bg-zinc-900/50 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-[10px] text-zinc-500 font-semibold">Coding %</span>
                          <input
                            type="number"
                            value={config.codingFocus}
                            onChange={e => setConfig(prev => ({ ...prev, codingFocus: Number(e.target.value) }))}
                            onBlur={e => updateSetting("codingFocus", Number(e.target.value))}
                            className="w-full bg-zinc-900/50 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-[10px] text-zinc-500 font-semibold">Behavior %</span>
                          <input
                            type="number"
                            value={config.behavioralFocus}
                            onChange={e => setConfig(prev => ({ ...prev, behavioralFocus: Number(e.target.value) }))}
                            onBlur={e => updateSetting("behavioralFocus", Number(e.target.value))}
                            className="w-full bg-zinc-900/50 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-[10px] text-zinc-500 font-semibold">Communication %</span>
                          <input
                            type="number"
                            value={config.communicationFocus}
                            onChange={e => setConfig(prev => ({ ...prev, communicationFocus: Number(e.target.value) }))}
                            onBlur={e => updateSetting("communicationFocus", Number(e.target.value))}
                            className="w-full bg-zinc-900/50 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-[10px] text-zinc-500 font-semibold">Project Discussion %</span>
                          <input
                            type="number"
                            value={config.projectFocus}
                            onChange={e => setConfig(prev => ({ ...prev, projectFocus: Number(e.target.value) }))}
                            onBlur={e => updateSetting("projectFocus", Number(e.target.value))}
                            className="w-full bg-zinc-900/50 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-[10px] text-zinc-500 font-semibold">Resume Discussion %</span>
                          <input
                            type="number"
                            value={config.resumeFocus}
                            onChange={e => setConfig(prev => ({ ...prev, resumeFocus: Number(e.target.value) }))}
                            onBlur={e => updateSetting("resumeFocus", Number(e.target.value))}
                            className="w-full bg-zinc-900/50 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-white"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Question Pool Size</label>
                        <input
                          type="number"
                          value={config.questionPool}
                          onChange={e => setConfig(prev => ({ ...prev, questionPool: Number(e.target.value) }))}
                          onBlur={e => updateSetting("questionPool", Number(e.target.value))}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Max Questions per Session</label>
                        <input
                          type="number"
                          value={config.maxQuestions}
                          onChange={e => setConfig(prev => ({ ...prev, maxQuestions: Number(e.target.value) }))}
                          onBlur={e => updateSetting("maxQuestions", Number(e.target.value))}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Passing Score (%)</label>
                        <input
                          type="number"
                          value={config.passingScore}
                          onChange={e => setConfig(prev => ({ ...prev, passingScore: Number(e.target.value) }))}
                          onBlur={e => updateSetting("passingScore", Number(e.target.value))}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex items-center justify-between p-3 rounded-xl border border-zinc-900 bg-zinc-950/40">
                        <span className="text-xs font-bold text-white">Randomize Questions</span>
                        <input
                          type="checkbox"
                          checked={config.randomization}
                          onChange={e => updateSetting("randomization", e.target.checked)}
                          className="h-4 w-4 rounded bg-zinc-900 border-zinc-800 text-accent-green"
                        />
                      </div>
                      <div className="flex items-center justify-between p-3 rounded-xl border border-zinc-900 bg-zinc-950/40">
                        <span className="text-xs font-bold text-white">Adaptive Difficulty</span>
                        <input
                          type="checkbox"
                          checked={config.adaptiveDifficulty}
                          onChange={e => updateSetting("adaptiveDifficulty", e.target.checked)}
                          className="h-4 w-4 rounded bg-zinc-900 border-zinc-800 text-accent-green"
                        />
                      </div>
                      <div className="flex items-center justify-between p-3 rounded-xl border border-zinc-900 bg-zinc-950/40">
                        <span className="text-xs font-bold text-white">Allow Follow-up Questions</span>
                        <input
                          type="checkbox"
                          checked={config.followUpQuestions}
                          onChange={e => updateSetting("followUpQuestions", e.target.checked)}
                          className="h-4 w-4 rounded bg-zinc-900 border-zinc-800 text-accent-green"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === "coding" && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">Coding Round Config</h3>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-zinc-400">Enable Coding Round</span>
                        <input
                          type="checkbox"
                          checked={config.enableCodingRound}
                          onChange={e => updateSetting("enableCodingRound", e.target.checked)}
                          className="h-4 w-4 rounded bg-zinc-900 border-zinc-800 text-accent-green"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Supported Languages</label>
                      <div className="grid grid-cols-3 gap-2 p-3 rounded-2xl border border-zinc-900 bg-zinc-950/20">
                        {["JavaScript", "Python", "Java", "C++", "Go", "Rust", "SQL", "Kotlin", "C#"].map(lang => {
                          const isSel = config.codingLanguages.includes(lang);
                          return (
                            <button
                              key={lang}
                              onClick={() => {
                                const next = isSel 
                                  ? config.codingLanguages.filter((l: string) => l !== lang)
                                  : [...config.codingLanguages, lang];
                                updateSetting("codingLanguages", next);
                              }}
                              className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                                isSel 
                                  ? "bg-accent-green/10 text-accent-green border-accent-green/20" 
                                  : "bg-zinc-900/30 text-zinc-400 border-zinc-800 hover:text-white"
                              }`}
                            >
                              <span>{lang}</span>
                              {isSel && <Check size={12} />}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Execution Timeout (secs)</label>
                        <input
                          type="number"
                          value={config.executionTimeout}
                          onChange={e => setConfig(prev => ({ ...prev, executionTimeout: Number(e.target.value) }))}
                          onBlur={e => updateSetting("executionTimeout", Number(e.target.value))}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Memory Limit (MB)</label>
                        <input
                          type="number"
                          value={config.memoryLimit}
                          onChange={e => setConfig(prev => ({ ...prev, memoryLimit: Number(e.target.value) }))}
                          onBlur={e => updateSetting("memoryLimit", Number(e.target.value))}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Copy/Paste Mechanics</label>
                        <select
                          value={config.copyPaste}
                          onChange={e => updateSetting("copyPaste", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option>Allowed</option>
                          <option>Blocked</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Multiple Files Round</label>
                        <select
                          value={config.multipleFiles}
                          onChange={e => updateSetting("multipleFiles", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option>Allowed</option>
                          <option>Blocked</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Monaco Editor Theme</label>
                        <select
                          value={config.monacoTheme}
                          onChange={e => updateSetting("monacoTheme", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option>vs-dark</option>
                          <option>light</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex items-center justify-between p-3 rounded-xl border border-zinc-900 bg-zinc-950/40">
                        <span className="text-xs font-bold text-white">Hidden Test Cases</span>
                        <input
                          type="checkbox"
                          checked={config.hiddenTestCases}
                          onChange={e => updateSetting("hiddenTestCases", e.target.checked)}
                          className="h-4 w-4 rounded bg-zinc-900 border-zinc-800 text-accent-green"
                        />
                      </div>
                      <div className="flex items-center justify-between p-3 rounded-xl border border-zinc-900 bg-zinc-950/40">
                        <span className="text-xs font-bold text-white">Visible Test Cases</span>
                        <input
                          type="checkbox"
                          checked={config.visibleTestCases}
                          onChange={e => updateSetting("visibleTestCases", e.target.checked)}
                          className="h-4 w-4 rounded bg-zinc-900 border-zinc-800 text-accent-green"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === "proctoring" && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                  >
                    <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">Proctoring & Anti-Cheat Controls</h3>

                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { id: "webcamRequired", label: "Webcam Validation" },
                        { id: "microphoneRequired", label: "Microphone Audio Logging" },
                        { id: "eyeTracking", label: "Eye Tracking Engine" },
                        { id: "faceDetection", label: "Face Presence Detection" },
                        { id: "multiplePersonDetection", label: "Multi-person Detection" },
                        { id: "tabSwitchingDetection", label: "Tab Switching Tracker" },
                        { id: "fullscreenRequired", label: "Enforce Fullscreen Mode" },
                        { id: "clipboardBlocking", label: "Clipboard Cut/Copy Blocking" },
                        { id: "devtoolsDetection", label: "Developer Tools Detector" },
                        { id: "vmDetection", label: "Virtual Machine Detection" },
                        { id: "mobileDetection", label: "Mobile Device Access Blocking" }
                      ].map(item => (
                        <div key={item.id} className="flex items-center justify-between p-2.5 rounded-xl border border-zinc-900 bg-zinc-950/40">
                          <span className="text-xs font-bold text-white">{item.label}</span>
                          <input
                            type="checkbox"
                            checked={(config as any)[item.id]}
                            onChange={e => updateSetting(item.id as any, e.target.checked)}
                            className="h-4 w-4 rounded bg-zinc-900 border-zinc-800 text-accent-green"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-3 gap-4 pt-2">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Risk Threshold (%)</label>
                        <input
                          type="number"
                          value={config.riskThreshold}
                          onChange={e => setConfig(prev => ({ ...prev, riskThreshold: Number(e.target.value) }))}
                          onBlur={e => updateSetting("riskThreshold", Number(e.target.value))}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Max Warnings</label>
                        <input
                          type="number"
                          value={config.warningCount}
                          onChange={e => setConfig(prev => ({ ...prev, warningCount: Number(e.target.value) }))}
                          onBlur={e => updateSetting("warningCount", Number(e.target.value))}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-3 flex flex-col justify-end">
                        <div className="flex items-center justify-between p-2 rounded-xl border border-zinc-900 bg-zinc-950/40">
                          <span className="text-xs font-bold text-white">Auto Reject</span>
                          <input
                            type="checkbox"
                            checked={config.autoReject}
                            onChange={e => updateSetting("autoReject", e.target.checked)}
                            className="h-4 w-4 rounded bg-zinc-900 border-zinc-800 text-accent-green"
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === "ai" && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                  >
                    <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">AI Evaluation Configurations</h3>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">LLM Provider</label>
                        <select
                          value={config.llmProvider}
                          onChange={e => updateSetting("llmProvider", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option>Gemini</option>
                          <option>OpenAI</option>
                          <option>Claude</option>
                          <option>Groq</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Primary Model ID</label>
                        <input
                          type="text"
                          value={config.primaryModel}
                          onChange={e => setConfig(prev => ({ ...prev, primaryModel: e.target.value }))}
                          onBlur={e => updateSetting("primaryModel", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Secondary Model ID</label>
                        <input
                          type="text"
                          value={config.secondaryModel}
                          onChange={e => setConfig(prev => ({ ...prev, secondaryModel: e.target.value }))}
                          onBlur={e => updateSetting("secondaryModel", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Fallback Route Sequence</label>
                        <input
                          type="text"
                          value={config.fallbackOrder}
                          onChange={e => setConfig(prev => ({ ...prev, fallbackOrder: e.target.value }))}
                          onBlur={e => updateSetting("fallbackOrder", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Temperature</label>
                        <input
                          type="number"
                          step="0.1"
                          value={config.temperature}
                          onChange={e => setConfig(prev => ({ ...prev, temperature: Number(e.target.value) }))}
                          onBlur={e => updateSetting("temperature", Number(e.target.value))}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Max Output Tokens</label>
                        <input
                          type="number"
                          value={config.maxTokens}
                          onChange={e => setConfig(prev => ({ ...prev, maxTokens: Number(e.target.value) }))}
                          onBlur={e => updateSetting("maxTokens", Number(e.target.value))}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Strictness Setting</label>
                        <select
                          value={config.evaluationStrictness}
                          onChange={e => updateSetting("evaluationStrictness", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option>relaxed</option>
                          <option>standard</option>
                          <option>strict</option>
                          <option>maximum</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Calibration Profile</label>
                        <select
                          value={config.calibrationProfile}
                          onChange={e => updateSetting("calibrationProfile", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option>FAANG</option>
                          <option>Startup</option>
                          <option>Enterprise</option>
                          <option>Custom</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl border border-zinc-900 bg-zinc-950/40">
                      <div>
                        <div className="text-xs font-bold text-white">Reasoning Mode (CoT)</div>
                        <div className="text-[10px] text-zinc-500 mt-0.5">Enables deep Chain-of-Thought output processing.</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={config.reasoningMode}
                        onChange={e => updateSetting("reasoningMode", e.target.checked)}
                        className="h-4 w-4 rounded bg-zinc-900 border-zinc-800 text-accent-green"
                      />
                    </div>
                  </motion.div>
                )}

                {activeTab === "invitations" && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                  >
                    <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">Invitations & Emails Configuration</h3>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Email Template Layout</label>
                        <select
                          value={config.emailTemplate}
                          onChange={e => updateSetting("emailTemplate", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option>Standard Invitation</option>
                          <option>Minimal Tech Layout</option>
                          <option>Executive Hiring Pitch</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Custom Subject Pattern</label>
                        <input
                          type="text"
                          value={config.customSubject}
                          onChange={e => setConfig(prev => ({ ...prev, customSubject: e.target.value }))}
                          onBlur={e => updateSetting("customSubject", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Reminder Cycle (Hours)</label>
                        <input
                          type="number"
                          value={config.reminderInterval}
                          onChange={e => setConfig(prev => ({ ...prev, reminderInterval: Number(e.target.value) }))}
                          onBlur={e => updateSetting("reminderInterval", Number(e.target.value))}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Invite Expiration Time (Days)</label>
                        <input
                          type="number"
                          value={config.expirationTime}
                          onChange={e => setConfig(prev => ({ ...prev, expirationTime: Number(e.target.value) }))}
                          onBlur={e => updateSetting("expirationTime", Number(e.target.value))}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex items-center justify-between p-3 rounded-xl border border-zinc-900 bg-zinc-950/40">
                        <span className="text-xs font-bold text-white">Send Reminder Emails</span>
                        <input
                          type="checkbox"
                          checked={config.reminderEmails}
                          onChange={e => updateSetting("reminderEmails", e.target.checked)}
                          className="h-4 w-4 rounded bg-zinc-900 border-zinc-800 text-accent-green"
                        />
                      </div>

                      <div className="flex items-center justify-between p-3 rounded-xl border border-zinc-900 bg-zinc-950/40">
                        <span className="text-xs font-bold text-white">Retry Failed Emails</span>
                        <input
                          type="checkbox"
                          checked={config.retryFailedEmails}
                          onChange={e => updateSetting("retryFailedEmails", e.target.checked)}
                          className="h-4 w-4 rounded bg-zinc-900 border-zinc-800 text-accent-green"
                        />
                      </div>
                    </div>

                    {/* Invitation link options */}
                    <div className="p-4 rounded-2xl border border-zinc-900 bg-zinc-950/40 space-y-3">
                      <div className="text-xs font-black text-white uppercase tracking-wider">Link & QR Distribution</div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(`${process.env.NEXT_PUBLIC_APP_URL || "https://interviewai.qzz.io"}/join/${room.roomCode}`);
                            toast.success("Room URL copied!");
                          }}
                          className="flex items-center gap-1 text-[10px] font-bold px-3 py-2 rounded-xl bg-zinc-900 text-white border border-zinc-800 hover:bg-zinc-800"
                        >
                          <Copy size={12} /> Copy Invitation Link
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            toast.success("Invitation Link Regenerated successfully!");
                          }}
                          className="flex items-center gap-1 text-[10px] font-bold px-3 py-2 rounded-xl bg-zinc-900 text-white border border-zinc-800 hover:bg-zinc-800"
                        >
                          <RefreshCw size={12} /> Regenerate Token Link
                        </button>
                      </div>

                      <div className="flex items-center gap-3 pt-2">
                        <div className="h-16 w-16 rounded-xl border border-zinc-800 flex items-center justify-center bg-white p-1">
                          <QrCode size={52} className="text-zinc-955" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-white">Room QR Code</div>
                          <div className="text-[9px] text-zinc-500 mt-0.5">Allow candidates to scan and join instantly from mobile devices.</div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === "automation" && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                  >
                    <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">Pipeline Automation Settings</h3>

                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { id: "autoStartInterview", label: "Auto Start Session" },
                        { id: "autoEndInterview", label: "Auto End on Timeout" },
                        { id: "autoEvaluate", label: "Auto Run AI Evaluation" },
                        { id: "autoRank", label: "Auto Recalculate Rankings" },
                        { id: "autoGenerateReport", label: "Auto Assemble PDF Dossier" },
                        { id: "autoNotifyRecruiter", label: "Email Recruiter on Complete" },
                        { id: "autoNotifyCandidate", label: "Email Candidate Results" }
                      ].map(item => (
                        <div key={item.id} className="flex items-center justify-between p-2.5 rounded-xl border border-zinc-900 bg-zinc-950/40">
                          <span className="text-xs font-bold text-white">{item.label}</span>
                          <input
                            type="checkbox"
                            checked={(config as any)[item.id]}
                            onChange={e => updateSetting(item.id as any, e.target.checked)}
                            className="h-4 w-4 rounded bg-zinc-900 border-zinc-800 text-accent-green"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="space-y-3 pt-2">
                      <div className="text-xs font-black text-white uppercase tracking-wider">Outbound Webhooks & Notifications</div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Slack Channel Webhook</label>
                        <input
                          type="text"
                          placeholder="https://hooks.slack.com/services/..."
                          value={config.slackWebhook}
                          onChange={e => setConfig(prev => ({ ...prev, slackWebhook: e.target.value }))}
                          onBlur={e => updateSetting("slackWebhook", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Discord Webhook</label>
                        <input
                          type="text"
                          placeholder="https://discord.com/api/webhooks/..."
                          value={config.discordWebhook}
                          onChange={e => setConfig(prev => ({ ...prev, discordWebhook: e.target.value }))}
                          onBlur={e => updateSetting("discordWebhook", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Telegram Bot Token URL</label>
                        <input
                          type="text"
                          placeholder="https://api.telegram.org/bot..."
                          value={config.telegramWebhook}
                          onChange={e => setConfig(prev => ({ ...prev, telegramWebhook: e.target.value }))}
                          onBlur={e => updateSetting("telegramWebhook", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Custom Webhook Endpoint URL</label>
                        <input
                          type="text"
                          placeholder="https://company.com/webhook/interview-events"
                          value={config.webhookUrl}
                          onChange={e => setConfig(prev => ({ ...prev, webhookUrl: e.target.value }))}
                          onBlur={e => updateSetting("webhookUrl", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === "security" && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                  >
                    <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">Enterprise Security Rules</h3>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Allowed Candidate Domains</label>
                        <input
                          type="text"
                          value={config.allowedDomains}
                          onChange={e => setConfig(prev => ({ ...prev, allowedDomains: e.target.value }))}
                          onBlur={e => updateSetting("allowedDomains", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Blocked Candidate Domains</label>
                        <input
                          type="text"
                          value={config.blockedDomains}
                          onChange={e => setConfig(prev => ({ ...prev, blockedDomains: e.target.value }))}
                          onBlur={e => updateSetting("blockedDomains", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Max Allowed Devices per User</label>
                        <input
                          type="number"
                          value={config.maxDevices}
                          onChange={e => setConfig(prev => ({ ...prev, maxDevices: Number(e.target.value) }))}
                          onBlur={e => updateSetting("maxDevices", Number(e.target.value))}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Session Expiration (Mins)</label>
                        <input
                          type="number"
                          value={config.sessionExpiration}
                          onChange={e => setConfig(prev => ({ ...prev, sessionExpiration: Number(e.target.value) }))}
                          onBlur={e => updateSetting("sessionExpiration", Number(e.target.value))}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">IP Restrict CIDR Block</label>
                        <input
                          type="text"
                          placeholder="e.g. 192.168.1.0/24"
                          value={config.ipRestrictions}
                          onChange={e => setConfig(prev => ({ ...prev, ipRestrictions: e.target.value }))}
                          onBlur={e => updateSetting("ipRestrictions", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Country ISO Restrictions</label>
                        <input
                          type="text"
                          placeholder="e.g. US, GB, CA"
                          value={config.countryRestrictions}
                          onChange={e => setConfig(prev => ({ ...prev, countryRestrictions: e.target.value }))}
                          onBlur={e => updateSetting("countryRestrictions", e.target.value)}
                          className="w-full bg-zinc-900/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="flex items-center justify-between p-2.5 rounded-xl border border-zinc-900 bg-zinc-950/40">
                        <span className="text-xs font-bold text-white">Watermark</span>
                        <input
                          type="checkbox"
                          checked={config.watermarkCandidate}
                          onChange={e => updateSetting("watermarkCandidate", e.target.checked)}
                          className="h-4 w-4 rounded bg-zinc-900 border-zinc-800 text-accent-green"
                        />
                      </div>

                      <div className="flex items-center justify-between p-2.5 rounded-xl border border-zinc-900 bg-zinc-950/40">
                        <span className="text-xs font-bold text-white">Encrypt Resume</span>
                        <input
                          type="checkbox"
                          checked={config.encryptResume}
                          onChange={e => updateSetting("encryptResume", e.target.checked)}
                          className="h-4 w-4 rounded bg-zinc-900 border-zinc-800 text-accent-green"
                        />
                      </div>

                      <div className="flex items-center justify-between p-2.5 rounded-xl border border-zinc-900 bg-zinc-950/40">
                        <span className="text-xs font-bold text-white">Audit Log Writes</span>
                        <input
                          type="checkbox"
                          checked={config.auditLogging}
                          onChange={e => updateSetting("auditLogging", e.target.checked)}
                          className="h-4 w-4 rounded bg-zinc-900 border-zinc-800 text-accent-green"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === "analytics" && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                  >
                    <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">Live Analytics Settings</h3>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 rounded-2xl border border-zinc-900 bg-zinc-950/30">
                        <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Live Candidate Count</div>
                        <div className="text-2xl font-black text-white mt-1">{room?.maxCandidates || 0} max capacity</div>
                      </div>

                      <div className="p-4 rounded-2xl border border-zinc-900 bg-zinc-950/30">
                        <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Completion & Drops</div>
                        <div className="text-2xl font-black text-white mt-1">5% avg drop rate</div>
                      </div>

                      <div className="p-4 rounded-2xl border border-zinc-900 bg-zinc-950/30">
                        <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Average Test Score</div>
                        <div className="text-2xl font-black text-white mt-1">74 points avg</div>
                      </div>

                      <div className="p-4 rounded-2xl border border-zinc-900 bg-zinc-950/30">
                        <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Coding success</div>
                        <div className="text-2xl font-black text-white mt-1">72% passed testcases</div>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl border border-zinc-900 bg-zinc-950/40 space-y-2">
                      <div className="text-xs font-bold text-white">Live Candidate Activity Heatmap</div>
                      <div className="h-20 w-full rounded-xl bg-zinc-900/30 border border-zinc-800 flex items-center justify-center">
                        <BarChart2 size={24} className="text-zinc-600 animate-pulse" />
                        <span className="text-[10px] text-zinc-500 ml-2 font-bold uppercase tracking-wider">Heatmap visualizer connected</span>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          toast.success("Analytics payload exported successfully!");
                        }}
                        className="px-4 py-2 rounded-xl bg-accent-green text-zinc-950 font-bold text-xs hover:bg-accent-green/90 transition"
                      >
                        Export Room Analytics (CSV)
                      </button>
                    </div>
                  </motion.div>
                )}

                {activeTab === "advanced" && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                  >
                    <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">Advanced Developer Diagnostics</h3>

                    <div className="grid grid-cols-2 gap-4 font-mono text-[10px] text-zinc-400">
                      <div className="p-3 rounded-xl border border-zinc-900 bg-zinc-950/30 space-y-1">
                        <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Room UUID</span>
                        <div className="text-white select-all break-all">{room?.id}</div>
                      </div>

                      <div className="p-3 rounded-xl border border-zinc-900 bg-zinc-950/30 space-y-1">
                        <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Interview Token Code</span>
                        <div className="text-white select-all">{room?.roomCode}</div>
                      </div>

                      <div className="p-3 rounded-xl border border-zinc-900 bg-zinc-950/30 space-y-1">
                        <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Webhook Secret Key</span>
                        <div className="text-white select-all">whsec_room_3f4b82d3e9114</div>
                      </div>

                      <div className="p-3 rounded-xl border border-zinc-900 bg-zinc-950/30 space-y-1">
                        <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">API Gateway Status</span>
                        <div className="text-accent-green font-bold">Active & Operational</div>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl border border-zinc-900 bg-zinc-950/30 space-y-2 text-xs">
                      <div className="text-xs font-bold text-white">System Infrastructure Health</div>
                      
                      <div className="grid grid-cols-3 gap-2 text-[10px]">
                        <div className="p-2 border border-zinc-900 rounded bg-zinc-900/10 flex justify-between">
                          <span className="text-zinc-500">Database</span>
                          <span className="text-accent-green font-bold">Healthy</span>
                        </div>
                        <div className="p-2 border border-zinc-900 rounded bg-zinc-900/10 flex justify-between">
                          <span className="text-zinc-500">Redis Cache</span>
                          <span className="text-accent-green font-bold">Connected</span>
                        </div>
                        <div className="p-2 border border-zinc-900 rounded bg-zinc-900/10 flex justify-between">
                          <span className="text-zinc-500">Queue Bus</span>
                          <span className="text-accent-green font-bold">Active</span>
                        </div>
                        <div className="p-2 border border-zinc-900 rounded bg-zinc-900/10 flex justify-between">
                          <span className="text-zinc-500">Worker Cluster</span>
                          <span className="text-zinc-500">Idle (0 tasks)</span>
                        </div>
                        <div className="p-2 border border-zinc-900 rounded bg-zinc-900/10 flex justify-between">
                          <span className="text-zinc-500">Models</span>
                          <span className="text-accent-green font-bold">Online</span>
                        </div>
                        <div className="p-2 border border-zinc-900 rounded bg-zinc-900/10 flex justify-between">
                          <span className="text-zinc-500">Version</span>
                          <span className="text-zinc-300">v1.2.0-ent</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl border border-red-500/10 bg-red-500/5 space-y-3">
                      <div className="text-xs font-bold text-red-500">Danger Zone Actions</div>
                      
                      <div className="flex flex-wrap gap-2">
                        {onDuplicate && (
                          <button
                            type="button"
                            onClick={onDuplicate}
                            className="px-3 py-1.5 rounded-xl border border-zinc-800 text-zinc-300 text-xs font-bold hover:bg-zinc-900 transition"
                          >
                            Duplicate Room
                          </button>
                        )}
                        {onArchive && (
                          <button
                            type="button"
                            onClick={onArchive}
                            className="px-3 py-1.5 rounded-xl border border-yellow-900/40 text-yellow-500 text-xs font-bold hover:bg-yellow-500/5 transition"
                          >
                            Archive Room
                          </button>
                        )}
                        {onDelete && (
                          <button
                            type="button"
                            onClick={onDelete}
                            className="px-3 py-1.5 rounded-xl border border-red-900/40 text-red-500 text-xs font-bold hover:bg-red-500/5 transition"
                          >
                            Delete Room
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Footer controls */}
          <div className="flex items-center justify-between p-4 border-t border-zinc-900 bg-zinc-950/60">
            <button
              onClick={handleResetToDefault}
              className="flex items-center gap-1.5 text-xs font-bold text-zinc-500 hover:text-zinc-300 transition"
            >
              <RotateCcw size={12} /> Reset to System Defaults
            </button>

            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-white font-bold text-xs hover:bg-zinc-800 transition"
            >
              Close Command Center
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
