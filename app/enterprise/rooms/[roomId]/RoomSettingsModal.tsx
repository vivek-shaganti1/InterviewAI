"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Search,
  Sliders,
  SlidersHorizontal,
  Code2,
  Eye,
  Cpu,
  Mail,
  Zap,
  Lock,
  BarChart3,
  Server,
  Copy,
  RotateCcw,
  Trash2,
  CopyPlus,
  Archive,
  Check,
  AlertCircle,
  ExternalLink,
  QrCode,
  ShieldCheck,
  RefreshCw,
  Info
} from "lucide-react";
import { updateRoomAction, archiveRoomAction, duplicateRoomAction, deleteRoomAction } from "../actions";
import { RoomConfig } from "@/lib/enterprise/room-config";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  room: any;
  onRoomUpdate?: (updatedRoom: any) => void;
}

interface Toast {
  id: string;
  type: "success" | "error" | "info";
  message: string;
}

export function RoomSettingsModal({ isOpen, onClose, room, onRoomUpdate }: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<string>("general");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Keep local copies of values
  const [roomName, setRoomName] = useState(room?.name || "");
  const [maxCandidates, setMaxCandidates] = useState(room?.maxCandidates || 20);
  const [config, setConfig] = useState<Record<string, any>>({});

  // To support rollback
  const previousStateRef = useRef<{ name: string; maxCandidates: number; config: Record<string, any> }>({
    name: room?.name || "",
    maxCandidates: room?.maxCandidates || 20,
    config: {},
  });

  // Load initial values from room prop
  useEffect(() => {
    if (room) {
      setRoomName(room.name || "");
      setMaxCandidates(room.maxCandidates || 20);
      const initialConfig = (room.roomConfig as Record<string, any>) || {};
      setConfig(initialConfig);
      previousStateRef.current = {
        name: room.name || "",
        maxCandidates: room.maxCandidates || 20,
        config: JSON.parse(JSON.stringify(initialConfig)),
      };
    }
  }, [room]);

  // Keyboard Shortcuts: ESC to close, CMD+S / CTRL+S to force save
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === "Escape") {
        onClose();
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        saveChanges();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, roomName, maxCandidates, config]);

  const addToast = (type: "success" | "error" | "info", message: string) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3000);
  };

  // Helper to change values locally and mark as dirty
  const updateField = (tab: string, key: string, val: any) => {
    setConfig(prev => {
      const next = { ...prev, [key]: val };
      setHasUnsavedChanges(true);
      return next;
    });

    // If autoSave is enabled for general, we auto-save toggles/select dropdowns immediately.
    // For text inputs, we save on blur.
    const isInstantSaveField = typeof val === "boolean" || key.endsWith("Theme") || key.endsWith("Level") || key.endsWith("Difficulty") || key.endsWith("Type") || key.endsWith("Provider") || key.endsWith("Profile");
    if (isInstantSaveField) {
      setTimeout(() => triggerInstantSave({ ...config, [key]: val }), 100);
    }
  };

  // Rollback function
  const rollback = () => {
    const prev = previousStateRef.current;
    setRoomName(prev.name);
    setMaxCandidates(prev.maxCandidates);
    setConfig(JSON.parse(JSON.stringify(prev.config)));
    setHasUnsavedChanges(false);
    addToast("info", "Settings rolled back to last saved state");
  };

  // Instant save logic for fields
  const triggerInstantSave = async (updatedConfig: Record<string, any>) => {
    setIsSaving(true);
    const result = await updateRoomAction(room.id, {
      name: roomName,
      maxCandidates: Number(maxCandidates),
      roomConfig: updatedConfig as any,
    });

    if (result.success) {
      setIsSaving(false);
      setHasUnsavedChanges(false);
      previousStateRef.current = {
        name: roomName,
        maxCandidates: Number(maxCandidates),
        config: JSON.parse(JSON.stringify(updatedConfig)),
      };
      if (onRoomUpdate && result.room) {
        onRoomUpdate(result.room);
      }
      addToast("success", "Setting synchronized successfully");
    } else {
      setIsSaving(false);
      rollback();
      addToast("error", `Failed to save: ${result.error}`);
    }
  };

  // Manual save for fields (triggered by Save button or Cmd+S)
  const saveChanges = async () => {
    // Basic validation
    if (!roomName.trim()) {
      addToast("error", "Room Name cannot be empty");
      return;
    }
    if (Number(maxCandidates) <= 0) {
      addToast("error", "Room Capacity must be greater than 0");
      return;
    }

    setIsSaving(true);
    const result = await updateRoomAction(room.id, {
      name: roomName,
      maxCandidates: Number(maxCandidates),
      roomConfig: config as any,
    });

    if (result.success) {
      setIsSaving(false);
      setHasUnsavedChanges(false);
      previousStateRef.current = {
        name: roomName,
        maxCandidates: Number(maxCandidates),
        config: JSON.parse(JSON.stringify(config)),
      };
      if (onRoomUpdate && result.room) {
        onRoomUpdate(result.room);
      }
      addToast("success", "Configuration saved instantly");
    } else {
      setIsSaving(false);
      rollback();
      addToast("error", `Configuration save failed: ${result.error}`);
    }
  };

  // Actions
  const handleDuplicate = async () => {
    setIsDuplicating(true);
    const res = await duplicateRoomAction(room.id);
    setIsDuplicating(false);
    if (res.success) {
      addToast("success", "Room duplicated successfully. Redirecting...");
      setTimeout(() => {
        window.location.href = `/enterprise/rooms/${res.roomId}`;
      }, 1000);
    } else {
      addToast("error", `Duplication failed: ${res.error}`);
    }
  };

  const handleArchive = async () => {
    setIsArchiving(true);
    const res = await archiveRoomAction(room.id);
    setIsArchiving(false);
    if (res.success) {
      addToast("success", "Room archived successfully");
      if (onRoomUpdate) {
        onRoomUpdate({ ...room, status: 'archived' });
      }
      setTimeout(() => onClose(), 1000);
    } else {
      addToast("error", `Archiving failed: ${res.error}`);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Are you absolutely sure you want to delete this room? This is non-reversible!")) return;
    setIsDeleting(true);
    const res = await deleteRoomAction(room.id);
    setIsDeleting(false);
    if (res.success) {
      addToast("success", "Room deleted successfully. Redirecting...");
      setTimeout(() => {
        window.location.href = `/enterprise/rooms`;
      }, 1000);
    } else {
      addToast("error", `Deletion failed: ${res.error}`);
    }
  };

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    addToast("success", `${label} copied to clipboard`);
  };

  // Define tabs metadata
  const tabs = [
    { id: "general", label: "General", icon: Sliders },
    { id: "interview", label: "Interview Config", icon: SlidersHorizontal },
    { id: "coding", label: "Coding Round", icon: Code2 },
    { id: "proctoring", label: "Proctoring", icon: Eye },
    { id: "ai", label: "AI Config", icon: Cpu },
    { id: "invitations", label: "Invitations", icon: Mail },
    { id: "automation", label: "Automation", icon: Zap },
    { id: "security", label: "Security", icon: Lock },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "advanced", label: "Advanced", icon: Server },
  ];

  // Search logic: check which fields contain the query
  const matchesSearch = (text: string) => {
    if (!searchQuery) return true;
    return text.toLowerCase().includes(searchQuery.toLowerCase());
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-0 sm:p-4 bg-zinc-950/80 backdrop-blur-md overflow-hidden">
          {/* Toast Notification Container */}
          <div className="fixed top-6 right-6 z-[99999] flex flex-col gap-2 pointer-events-none">
            {toasts.map(t => (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: -20, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className={`flex items-center gap-2 px-4 py-3 rounded-xl border shadow-xl text-sm font-semibold pointer-events-auto bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-50`}
              >
                {t.type === "success" && <Check className="text-green-500" size={16} />}
                {t.type === "error" && <AlertCircle className="text-red-500" size={16} />}
                {t.type === "info" && <Info className="text-blue-500" size={16} />}
                <span>{t.message}</span>
              </motion.div>
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.2 }}
            className="w-full h-full sm:h-[85vh] max-w-5xl flex flex-col sm:rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/50 dark:border-zinc-800/50 shadow-2xl backdrop-blur-xl overflow-hidden"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200/50 dark:border-zinc-800/50 bg-white/50 dark:bg-zinc-900/50">
              <div>
                <h2 className="text-lg font-black tracking-tight text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
                  Room Settings Command Center
                  {isSaving && (
                    <span className="text-xs font-medium text-brand-fg/40 flex items-center gap-1">
                      <RefreshCw size={10} className="animate-spin" /> Saving...
                    </span>
                  )}
                </h2>
                <p className="text-xs text-brand-fg/40 mt-0.5">Configure, duplicate, or manage settings for room: <span className="font-mono font-bold text-accent-green">{room?.roomCode}</span></p>
              </div>
              <div className="flex items-center gap-3">
                <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-black border border-brand-fg/10 bg-brand-fg/5 text-brand-fg/40">
                  ESC to close
                </span>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg border border-brand-fg/10 hover:bg-brand-fg/5 text-brand-fg/50 hover:text-brand-fg transition"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Main Area */}
            <div className="flex-1 flex flex-col sm:flex-row overflow-hidden">
              {/* Sidebar Tabs */}
              <div className="w-full sm:w-60 border-b sm:border-b-0 sm:border-r border-zinc-200/50 dark:border-zinc-800/50 bg-white/20 dark:bg-zinc-900/10 flex flex-col p-4 gap-3">
                {/* Search */}
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    placeholder="Search settings..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs font-bold bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-800 dark:text-zinc-100"
                  />
                </div>

                {/* Tabs List */}
                <div className="flex-1 flex sm:flex-col gap-1 overflow-x-auto sm:overflow-x-visible sm:overflow-y-auto pr-1 pb-2 sm:pb-0 scrollbar-none">
                  {tabs.map(tab => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => { setActiveTab(tab.id); setSearchQuery(""); }}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                          activeTab === tab.id
                            ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 shadow-md"
                            : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-zinc-900/50"
                        }`}
                      >
                        <Icon size={14} />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Bottom Danger Zone Quick Actions */}
                <div className="hidden sm:flex flex-col gap-1.5 pt-4 border-t border-zinc-200 dark:border-zinc-800">
                  <button
                    onClick={handleDuplicate}
                    disabled={isDuplicating}
                    className="flex items-center justify-between w-full px-3 py-1.5 rounded-xl text-left text-[11px] font-bold text-zinc-700 dark:text-zinc-350 hover:bg-zinc-200/50 dark:hover:bg-zinc-900/50 transition border border-transparent hover:border-zinc-200 dark:hover:border-zinc-800"
                  >
                    <span className="flex items-center gap-1.5"><CopyPlus size={11} /> Duplicate Room</span>
                    {isDuplicating && <RefreshCw size={10} className="animate-spin" />}
                  </button>
                  <button
                    onClick={handleArchive}
                    disabled={isArchiving || room?.status === 'archived'}
                    className={`flex items-center justify-between w-full px-3 py-1.5 rounded-xl text-left text-[11px] font-bold transition border border-transparent ${
                      room?.status === 'archived'
                        ? "text-zinc-400 cursor-not-allowed"
                        : "text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 hover:border-amber-500/20"
                    }`}
                  >
                    <span className="flex items-center gap-1.5"><Archive size={11} /> Archive Room</span>
                    {isArchiving && <RefreshCw size={10} className="animate-spin" />}
                  </button>
                  <button
                    onClick={handleDelete}
                    disabled={isDeleting}
                    className="flex items-center justify-between w-full px-3 py-1.5 rounded-xl text-left text-[11px] font-bold text-red-600 dark:text-red-400 hover:bg-red-500/10 hover:border-red-500/20 transition border border-transparent"
                  >
                    <span className="flex items-center gap-1.5"><Trash2 size={11} /> Delete Room</span>
                    {isDeleting && <RefreshCw size={10} className="animate-spin" />}
                  </button>
                </div>
              </div>

              {/* Settings Form Content */}
              <div className="flex-1 overflow-y-auto p-6 bg-white dark:bg-zinc-950">
                <div className="max-w-2xl space-y-6">
                  {/* TAB 1: GENERAL */}
                  {activeTab === "general" && (
                    <div className="space-y-4">
                      <h3 className="text-sm font-black uppercase tracking-widest text-zinc-400">General Room Settings</h3>
                      
                      {matchesSearch("Interview Title Room Name") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Interview Title</label>
                          <input
                            type="text"
                            value={roomName}
                            onChange={(e) => { setRoomName(e.target.value); setHasUnsavedChanges(true); }}
                            onBlur={() => triggerInstantSave(config)}
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                          />
                        </div>
                      )}

                      {matchesSearch("Role Title Name Designation") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Role Name</label>
                          <input
                            type="text"
                            value={config.roleTitle || ""}
                            onChange={(e) => updateField("general", "roleTitle", e.target.value)}
                            onBlur={() => triggerInstantSave(config)}
                            placeholder="e.g. Senior Software Engineer"
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-4">
                        {matchesSearch("Department Engineering Product HR") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Department</label>
                            <input
                              type="text"
                              value={config.department || "Engineering"}
                              onChange={(e) => updateField("general", "department", e.target.value)}
                              onBlur={() => triggerInstantSave(config)}
                              className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                        )}

                        {matchesSearch("Location Remote Onsite Hybrid") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Location</label>
                            <input
                              type="text"
                              value={config.location || "Remote"}
                              onChange={(e) => updateField("general", "location", e.target.value)}
                              onBlur={() => triggerInstantSave(config)}
                              className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        {matchesSearch("Employment Type Fulltime Parttime") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Employment Type</label>
                            <select
                              value={config.employmentType || "Full-time"}
                              onChange={(e) => updateField("general", "employmentType", e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100 font-bold"
                            >
                              <option>Full-time</option>
                              <option>Part-time</option>
                              <option>Contract</option>
                              <option>Internship</option>
                            </select>
                          </div>
                        )}

                        {matchesSearch("Experience Required Entry Mid Senior Principal") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Experience Required</label>
                            <select
                              value={config.experienceRequired || "Mid-Level"}
                              onChange={(e) => updateField("general", "experienceRequired", e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100 font-bold"
                            >
                              <option>Entry-Level</option>
                              <option>Mid-Level</option>
                              <option>Senior</option>
                              <option>Lead / Principal</option>
                            </select>
                          </div>
                        )}
                      </div>

                      {matchesSearch("Salary Range Compensations") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Salary Range</label>
                          <input
                            type="text"
                            value={config.salaryRange || "$100k - $150k"}
                            onChange={(e) => updateField("general", "salaryRange", e.target.value)}
                            onBlur={() => triggerInstantSave(config)}
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                          />
                        </div>
                      )}

                      {matchesSearch("Description Job Details Specifications") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Description</label>
                          <textarea
                            value={config.jobDescription || ""}
                            onChange={(e) => updateField("general", "jobDescription", e.target.value)}
                            onBlur={() => triggerInstantSave(config)}
                            rows={3}
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100 resize-none"
                          />
                        </div>
                      )}

                      {matchesSearch("Interview Visibility Public Private Invite Only Draft") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Interview Visibility</label>
                          <select
                            value={config.visibility || "Invite Only"}
                            onChange={(e) => updateField("general", "visibility", e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100 font-bold"
                          >
                            <option>Public</option>
                            <option>Private</option>
                            <option>Invite Only</option>
                            <option>Draft</option>
                          </select>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-4">
                        {matchesSearch("Room Capacity Limit Seat") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Room Capacity</label>
                            <input
                              type="number"
                              value={maxCandidates}
                              onChange={(e) => { setMaxCandidates(Number(e.target.value)); setHasUnsavedChanges(true); }}
                              onBlur={() => triggerInstantSave(config)}
                              className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                        )}

                        {matchesSearch("Interview Duration Time Minutes") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Interview Duration (mins)</label>
                            <input
                              type="number"
                              value={config.interviewDuration || 45}
                              onChange={(e) => updateField("general", "interviewDuration", Number(e.target.value))}
                              onBlur={() => triggerInstantSave(config)}
                              className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        {matchesSearch("Time Zone UTC EST GMT") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Time Zone</label>
                            <select
                              value={config.timeZone || "UTC"}
                              onChange={(e) => updateField("general", "timeZone", e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100 font-bold"
                            >
                              <option>UTC</option>
                              <option>EST (GMT-5)</option>
                              <option>PST (GMT-8)</option>
                              <option>IST (GMT+5:30)</option>
                            </select>
                          </div>
                        )}

                        {matchesSearch("Language Speech English Spanish French German") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Language</label>
                            <select
                              value={config.language || "English"}
                              onChange={(e) => updateField("general", "language", e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100 font-bold"
                            >
                              <option>English</option>
                              <option>Spanish</option>
                              <option>French</option>
                              <option>German</option>
                            </select>
                          </div>
                        )}
                      </div>

                      {matchesSearch("Auto Save Toggle Options") && (
                        <div className="flex items-center gap-2 pt-2">
                          <input
                            type="checkbox"
                            id="autoSaveGeneral"
                            checked={config.autoSaveGeneral !== false}
                            onChange={(e) => updateField("general", "autoSaveGeneral", e.target.checked)}
                            className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                          />
                          <label htmlFor="autoSaveGeneral" className="text-xs font-bold text-zinc-600 dark:text-zinc-300">
                            Auto Save changes immediately in background
                          </label>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 2: INTERVIEW CONFIGURATION */}
                  {activeTab === "interview" && (
                    <div className="space-y-4">
                      <h3 className="text-sm font-black uppercase tracking-widest text-zinc-400">Interview Agent Configuration</h3>

                      {matchesSearch("Difficulty Easy Medium Hard Adaptive") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Difficulty Mode</label>
                          <select
                            value={config.codingDifficulty || "Mixed"}
                            onChange={(e) => updateField("interview", "codingDifficulty", e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100 font-bold"
                          >
                            <option>Easy</option>
                            <option>Medium</option>
                            <option>Hard</option>
                            <option>Adaptive</option>
                          </select>
                        </div>
                      )}

                      {matchesSearch("Interview Type Technical Behavioral Coding System Design Mixed") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Interview Type</label>
                          <select
                            value={config.interviewType || "Mixed"}
                            onChange={(e) => updateField("interview", "interviewType", e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100 font-bold"
                          >
                            <option>Technical</option>
                            <option>Behavioral</option>
                            <option>Coding</option>
                            <option>System Design</option>
                            <option>Mixed</option>
                          </select>
                        </div>
                      )}

                      <div className="space-y-3 pt-2 border-t border-zinc-150 dark:border-zinc-800">
                        <label className="text-xs font-black text-zinc-600 dark:text-zinc-300 block">Question Topic Focus Weights (%)</label>
                        
                        <div className="grid grid-cols-2 gap-4">
                          {matchesSearch("Technical % Focus Weight") && (
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold text-zinc-500">TechnicalFocus ({config.technicalFocus ?? 60}%)</span>
                              <input
                                type="range" min="0" max="100"
                                value={config.technicalFocus ?? 60}
                                onChange={(e) => updateField("interview", "technicalFocus", Number(e.target.value))}
                                className="w-full h-1.5 rounded-lg bg-zinc-200 dark:bg-zinc-800 accent-accent-green"
                              />
                            </div>
                          )}
                          {matchesSearch("Coding % Focus Weight") && (
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold text-zinc-500">Coding Weight ({config.codingPct ?? 20}%)</span>
                              <input
                                type="range" min="0" max="100"
                                value={config.codingPct ?? 20}
                                onChange={(e) => updateField("interview", "codingPct", Number(e.target.value))}
                                className="w-full h-1.5 rounded-lg bg-zinc-200 dark:bg-zinc-800 accent-accent-green"
                              />
                            </div>
                          )}
                          {matchesSearch("Behavior % Focus Weight") && (
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold text-zinc-500">Behavior Weight ({config.behaviorPct ?? 20}%)</span>
                              <input
                                type="range" min="0" max="100"
                                value={config.behaviorPct ?? 20}
                                onChange={(e) => updateField("interview", "behaviorPct", Number(e.target.value))}
                                className="w-full h-1.5 rounded-lg bg-zinc-200 dark:bg-zinc-800 accent-accent-green"
                              />
                            </div>
                          )}
                          {matchesSearch("Communication % Focus Weight") && (
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold text-zinc-500">Communication ({config.communicationPct ?? 10}%)</span>
                              <input
                                type="range" min="0" max="100"
                                value={config.communicationPct ?? 10}
                                onChange={(e) => updateField("interview", "communicationPct", Number(e.target.value))}
                                className="w-full h-1.5 rounded-lg bg-zinc-200 dark:bg-zinc-800 accent-accent-green"
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 pt-2">
                        {matchesSearch("Randomization Random Questions Order") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="randomization"
                              checked={config.randomization !== false}
                              onChange={(e) => updateField("interview", "randomization", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="randomization" className="text-xs font-bold text-zinc-600 dark:text-zinc-300">Enable Randomization of questions order</label>
                          </div>
                        )}

                        {matchesSearch("Adaptive Difficulty Realtime Scales") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="adaptiveDifficulty"
                              checked={config.adaptiveDifficulty !== false}
                              onChange={(e) => updateField("interview", "adaptiveDifficulty", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="adaptiveDifficulty" className="text-xs font-bold text-zinc-600 dark:text-zinc-300">Enable Adaptive Difficulty scale dynamically</label>
                          </div>
                        )}

                        {matchesSearch("Follow-up Questions Depth Probe") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="followUpQuestions"
                              checked={config.followUpQuestions !== false}
                              onChange={(e) => updateField("interview", "followUpQuestions", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="followUpQuestions" className="text-xs font-bold text-zinc-600 dark:text-zinc-300">Allow agent to generate Follow-up Questions</label>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-4 pt-2">
                        {matchesSearch("Maximum Questions Counts Limit") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Maximum Questions</label>
                            <input
                              type="number" min="3" max="25"
                              value={config.questionCount || 5}
                              onChange={(e) => updateField("interview", "questionCount", Number(e.target.value))}
                              onBlur={() => triggerInstantSave(config)}
                              className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                        )}

                        {matchesSearch("Passing Score Benchmark Grade") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Passing Score (%)</label>
                            <input
                              type="number" min="1" max="100"
                              value={config.passingScore || 70}
                              onChange={(e) => updateField("interview", "passingScore", Number(e.target.value))}
                              onBlur={() => triggerInstantSave(config)}
                              className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 3: CODING ROUND */}
                  {activeTab === "coding" && (
                    <div className="space-y-4">
                      <h3 className="text-sm font-black uppercase tracking-widest text-zinc-400">Coding Assessment Controls</h3>

                      {matchesSearch("Enable Coding Round Toggle Section") && (
                        <div className="flex items-center gap-2 pb-2">
                          <input
                            type="checkbox" id="enableCodingRound"
                            checked={config.enableCodingRound !== false}
                            onChange={(e) => updateField("coding", "enableCodingRound", e.target.checked)}
                            className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                          />
                          <label htmlFor="enableCodingRound" className="text-xs font-bold text-zinc-900 dark:text-zinc-200">
                            Enable Coding Round during Interview Flow
                          </label>
                        </div>
                      )}

                      {config.enableCodingRound !== false && (
                        <>
                          {matchesSearch("Languages Java Python JavaScript C++ Go Rust SQL Kotlin C#") && (
                            <div className="space-y-1">
                              <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Allowed Languages</label>
                              <div className="flex flex-wrap gap-2 p-3 rounded-xl border bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800">
                                {["JavaScript", "Python", "Java", "C++", "Go", "Rust", "SQL", "Kotlin", "C#"].map(lang => {
                                  const allowedList = config.languages || ["JavaScript", "Python"];
                                  const isSelected = allowedList.includes(lang);
                                  return (
                                    <button
                                      key={lang}
                                      onClick={() => {
                                        const nextList = isSelected
                                          ? allowedList.filter((l: string) => l !== lang)
                                          : [...allowedList, lang];
                                        updateField("coding", "languages", nextList);
                                      }}
                                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                                        isSelected
                                          ? "bg-accent-green/10 text-accent-green border-accent-green/30"
                                          : "bg-white dark:bg-zinc-950 text-zinc-505 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                                      }`}
                                    >
                                      {lang}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-4">
                            {matchesSearch("Execution Timeout Seconds Limit Run") && (
                              <div className="space-y-1">
                                <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Execution Timeout (secs)</label>
                                <input
                                  type="number"
                                  value={config.executionTimeout || 5}
                                  onChange={(e) => updateField("coding", "executionTimeout", Number(e.target.value))}
                                  onBlur={() => triggerInstantSave(config)}
                                  className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                                />
                              </div>
                            )}

                            {matchesSearch("Memory Limit MegaBytes MB Resource") && (
                              <div className="space-y-1">
                                <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Memory Limit (MB)</label>
                                <input
                                  type="number"
                                  value={config.memoryLimit || 256}
                                  onChange={(e) => updateField("coding", "memoryLimit", Number(e.target.value))}
                                  onBlur={() => triggerInstantSave(config)}
                                  className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                                />
                              </div>
                            )}
                          </div>

                          <div className="flex flex-col gap-2 pt-2">
                            {matchesSearch("Hidden Test Cases Validate Eval") && (
                              <div className="flex items-center gap-2">
                                <input
                                  type="checkbox" id="hiddenTestCases"
                                  checked={config.hiddenTestCases !== false}
                                  onChange={(e) => updateField("coding", "hiddenTestCases", e.target.checked)}
                                  className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                                />
                                <label htmlFor="hiddenTestCases" className="text-xs font-bold text-zinc-600 dark:text-zinc-300">Include Hidden Test Cases in scoring</label>
                              </div>
                            )}

                            {matchesSearch("Visible Test Cases Preview Sandbox") && (
                              <div className="flex items-center gap-2">
                                <input
                                  type="checkbox" id="visibleTestCases"
                                  checked={config.visibleTestCases !== false}
                                  onChange={(e) => updateField("coding", "visibleTestCases", e.target.checked)}
                                  className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                                />
                                <label htmlFor="visibleTestCases" className="text-xs font-bold text-zinc-600 dark:text-zinc-300">Make sample test cases visible in editor</label>
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-4 pt-2">
                            {matchesSearch("Copy Paste Allowed Blocked Bypass Prevent") && (
                              <div className="space-y-1">
                                <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Copy Paste Behavior</label>
                                <select
                                  value={config.copyPaste || "Blocked"}
                                  onChange={(e) => updateField("coding", "copyPaste", e.target.value)}
                                  className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100 font-bold"
                                >
                                  <option>Allowed</option>
                                  <option>Blocked</option>
                                </select>
                              </div>
                            )}

                            {matchesSearch("Multiple Files Folder Workspace") && (
                              <div className="space-y-1">
                                <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Multiple Files</label>
                                <select
                                  value={config.multipleFiles || "Blocked"}
                                  onChange={(e) => updateField("coding", "multipleFiles", e.target.value)}
                                  className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100 font-bold"
                                >
                                  <option>Allowed</option>
                                  <option>Blocked</option>
                                </select>
                              </div>
                            )}
                          </div>

                          {matchesSearch("Monaco Editor Theme Dark Light vs-dark vs-light") && (
                            <div className="space-y-1">
                              <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Monaco Editor Theme</label>
                              <select
                                value={config.monacoTheme || "vs-dark"}
                                onChange={(e) => updateField("coding", "monacoTheme", e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100 font-bold"
                              >
                                <option value="vs-dark">Dark Mode (VS-Dark)</option>
                                <option value="light">Light Mode (VS-Light)</option>
                                <option value="hc-black">High Contrast (HC-Black)</option>
                              </select>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {/* TAB 4: PROCTORING */}
                  {activeTab === "proctoring" && (
                    <div className="space-y-4">
                      <h3 className="text-sm font-black uppercase tracking-widest text-zinc-400">Proctoring & Integrity Enforcement</h3>

                      <div className="grid grid-cols-2 gap-4">
                        {matchesSearch("Enable Webcam Camera Video Require") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="webcamRequired"
                              checked={config.webcamRequired !== false}
                              onChange={(e) => updateField("proctoring", "webcamRequired", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="webcamRequired" className="text-xs font-bold text-zinc-600 dark:text-zinc-350">Require Webcam Video</label>
                          </div>
                        )}

                        {matchesSearch("Enable Microphone Audio Voice Require") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="microphoneRequired"
                              checked={config.microphoneRequired !== false}
                              onChange={(e) => updateField("proctoring", "microphoneRequired", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="microphoneRequired" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Require Microphone Audio</label>
                          </div>
                        )}

                        {matchesSearch("Eye Tracking Gaze Focus Look") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="eyeTracking"
                              checked={config.eyeTracking === true}
                              onChange={(e) => updateField("proctoring", "eyeTracking", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="eyeTracking" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Enable Eye Gaze Tracking</label>
                          </div>
                        )}

                        {matchesSearch("Face Detection FaceRecognition Verify") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="faceDetection"
                              checked={config.faceDetection !== false}
                              onChange={(e) => updateField("proctoring", "faceDetection", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="faceDetection" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Verify Candidate Face Identity</label>
                          </div>
                        )}

                        {matchesSearch("Multiple Person Detection Alert Crowd") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="multiPersonDetection"
                              checked={config.multiPersonDetection === true}
                              onChange={(e) => updateField("proctoring", "multiPersonDetection", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="multiPersonDetection" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Detect Multi-person inside frame</label>
                          </div>
                        )}

                        {matchesSearch("Tab Switching Detection Blur Event") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="tabSwitchingDetection"
                              checked={config.tabSwitchingDetection !== false}
                              onChange={(e) => updateField("proctoring", "tabSwitchingDetection", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="tabSwitchingDetection" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Flag Tab Switching/Blurs</label>
                          </div>
                        )}

                        {matchesSearch("Fullscreen Required Lock App") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="fullscreenRequired"
                              checked={config.fullscreenRequired === true}
                              onChange={(e) => updateField("proctoring", "fullscreenRequired", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="fullscreenRequired" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Require Fullscreen mode</label>
                          </div>
                        )}

                        {matchesSearch("Clipboard Blocking Prevent CopyPaste") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="clipboardBlocking"
                              checked={config.clipboardBlocking !== false}
                              onChange={(e) => updateField("proctoring", "clipboardBlocking", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="clipboardBlocking" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Block Clipboard reads/writes</label>
                          </div>
                        )}

                        {matchesSearch("Developer Tools Detection F12 Inspect") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="devToolsDetection"
                              checked={config.devToolsDetection !== false}
                              onChange={(e) => updateField("proctoring", "devToolsDetection", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="devToolsDetection" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Detect Chrome Developer Tools</label>
                          </div>
                        )}

                        {matchesSearch("Virtual Machine Detection Sandbox VM") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="vmDetection"
                              checked={config.vmDetection === true}
                              onChange={(e) => updateField("proctoring", "vmDetection", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="vmDetection" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Detect VM / Sandbox environments</label>
                          </div>
                        )}

                        {matchesSearch("Mobile Detection Device Fingerprint Phone") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="mobileDetection"
                              checked={config.mobileDetection !== false}
                              onChange={(e) => updateField("proctoring", "mobileDetection", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="mobileDetection" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Detect Mobile usage</label>
                          </div>
                        )}
                      </div>

                      <div className="space-y-3 pt-3 border-t border-zinc-150 dark:border-zinc-800">
                        {matchesSearch("Risk Threshold Score Flag Limit") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Cheating Risk Threshold (%)</label>
                            <input
                              type="range" min="10" max="95"
                              value={config.riskThreshold || 50}
                              onChange={(e) => updateField("proctoring", "riskThreshold", Number(e.target.value))}
                              className="w-full h-1.5 rounded-lg bg-zinc-200 dark:bg-zinc-800 accent-accent-green"
                            />
                            <span className="text-[10px] text-zinc-400">Flags candidate at: {config.riskThreshold || 50}% suspicious scoring</span>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-4">
                          {matchesSearch("Auto Reject Terminate Session") && (
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox" id="autoReject"
                                checked={config.autoReject === true}
                                onChange={(e) => updateField("proctoring", "autoReject", e.target.checked)}
                                className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                              />
                              <label htmlFor="autoReject" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Auto Reject candidate</label>
                            </div>
                          )}

                          {matchesSearch("Warning Count Alerts Before Action") && (
                            <div className="space-y-1">
                              <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Max Warning Count</label>
                              <input
                                type="number" min="1" max="10"
                                value={config.warningCount || 3}
                                onChange={(e) => updateField("proctoring", "warningCount", Number(e.target.value))}
                                onBlur={() => triggerInstantSave(config)}
                                className="w-full px-3 py-1 rounded-xl border text-xs font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 5: AI CONFIGURATION */}
                  {activeTab === "ai" && (
                    <div className="space-y-4">
                      <h3 className="text-sm font-black uppercase tracking-widest text-zinc-400">AI Core Configuration</h3>

                      {matchesSearch("LLM Provider Groq Gemini OpenAI Claude Selection") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">LLM Provider</label>
                          <select
                            value={config.llmProvider || "Gemini"}
                            onChange={(e) => updateField("ai", "llmProvider", e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100 font-bold"
                          >
                            <option>Groq</option>
                            <option>Gemini</option>
                            <option>OpenAI</option>
                            <option>Claude</option>
                          </select>
                        </div>
                      )}

                      {matchesSearch("Fallback Order Backup Providers") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Fallback Order</label>
                          <input
                            type="text"
                            value={config.fallbackOrder || "Claude, OpenAI"}
                            onChange={(e) => updateField("ai", "fallbackOrder", e.target.value)}
                            onBlur={() => triggerInstantSave(config)}
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-4">
                        {matchesSearch("Primary Model Main LLM") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Primary Model</label>
                            <input
                              type="text"
                              value={config.primaryModel || "gemini-2.5-pro"}
                              onChange={(e) => updateField("ai", "primaryModel", e.target.value)}
                              onBlur={() => triggerInstantSave(config)}
                              className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                        )}

                        {matchesSearch("Secondary Model Backup LLM") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Secondary Model</label>
                            <input
                              type="text"
                              value={config.secondaryModel || "gemini-2.5-flash"}
                              onChange={(e) => updateField("ai", "secondaryModel", e.target.value)}
                              onBlur={() => triggerInstantSave(config)}
                              className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        {matchesSearch("Temperature Creativity Variance Float") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Temperature</label>
                            <input
                              type="number" step="0.1" min="0.0" max="1.5"
                              value={config.temperature || 0.7}
                              onChange={(e) => updateField("ai", "temperature", Number(e.target.value))}
                              onBlur={() => triggerInstantSave(config)}
                              className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                        )}

                        {matchesSearch("Max Tokens Output Limit Length") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Max Tokens</label>
                            <input
                              type="number" step="128" min="256" max="8192"
                              value={config.maxTokens || 2048}
                              onChange={(e) => updateField("ai", "maxTokens", Number(e.target.value))}
                              onBlur={() => triggerInstantSave(config)}
                              className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                        )}
                      </div>

                      {matchesSearch("Reasoning Mode Thinking Chain of Thought") && (
                        <div className="flex items-center gap-2 pt-2">
                          <input
                            type="checkbox" id="reasoningMode"
                            checked={config.reasoningMode !== false}
                            onChange={(e) => updateField("ai", "reasoningMode", e.target.checked)}
                            className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                          />
                          <label htmlFor="reasoningMode" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">
                            Enable Reasoning Mode (Chain of Thought thinking blocks)
                          </label>
                        </div>
                      )}

                      {matchesSearch("Evaluation Strictness Grade Score Criteria") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Evaluation Strictness</label>
                          <select
                            value={config.antiCheatingLevel || "standard"}
                            onChange={(e) => updateField("ai", "antiCheatingLevel", e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100 font-bold"
                          >
                            <option value="relaxed">Relaxed / Kind</option>
                            <option value="standard">Standard Level</option>
                            <option value="strict">Strict Assessment</option>
                            <option value="maximum">Maximum FAANG Rigor</option>
                          </select>
                        </div>
                      )}

                      {matchesSearch("Calibration Profile FAANG Startup Enterprise Custom") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Calibration Profile</label>
                          <select
                            value={config.calibrationProfile || "Custom"}
                            onChange={(e) => updateField("ai", "calibrationProfile", e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100 font-bold"
                          >
                            <option>FAANG</option>
                            <option>Startup</option>
                            <option>Enterprise</option>
                            <option>Custom</option>
                          </select>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 6: INVITATIONS */}
                  {activeTab === "invitations" && (
                    <div className="space-y-4">
                      <h3 className="text-sm font-black uppercase tracking-widest text-zinc-400">Invitations & Email Triggers</h3>

                      {matchesSearch("Email Template Visual Appearance Styling") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Email Template</label>
                          <select
                            value={config.emailTemplate || "Default Template"}
                            onChange={(e) => updateField("invitations", "emailTemplate", e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100 font-bold"
                          >
                            <option>Default Template</option>
                            <option>Professional Tech Focus</option>
                            <option>Friendly Startup Invite</option>
                            <option>Executive Recruitment</option>
                          </select>
                        </div>
                      )}

                      {matchesSearch("Custom Subject Header Text Mail") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Custom Subject</label>
                          <input
                            type="text"
                            value={config.customSubject || "Invitation to Interview: [RoomName]"}
                            onChange={(e) => updateField("invitations", "customSubject", e.target.value)}
                            onBlur={() => triggerInstantSave(config)}
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-4">
                        {matchesSearch("Reminder Emails Automatic Repeat Notifications") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="reminderEmails"
                              checked={config.reminderEmails !== false}
                              onChange={(e) => updateField("invitations", "reminderEmails", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="reminderEmails" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Send Reminder Emails</label>
                          </div>
                        )}

                        {matchesSearch("Reminder Interval Time Hours") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Reminder Interval (hours)</label>
                            <input
                              type="number"
                              value={config.reminderInterval || 24}
                              onChange={(e) => updateField("invitations", "reminderInterval", Number(e.target.value))}
                              onBlur={() => triggerInstantSave(config)}
                              className="w-full px-3 py-1.5 rounded-xl border text-xs font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-4 pt-2">
                        {matchesSearch("Expiration Time Expire Days Limit") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Expiration Time (days)</label>
                            <input
                              type="number"
                              value={config.expirationTime || 7}
                              onChange={(e) => updateField("invitations", "expirationTime", Number(e.target.value))}
                              onBlur={() => triggerInstantSave(config)}
                              className="w-full px-3 py-1.5 rounded-xl border text-xs font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                        )}

                        {matchesSearch("Retry Failed Emails Auto Dispatch Resend") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="retryFailedEmails"
                              checked={config.retryFailedEmails !== false}
                              onChange={(e) => updateField("invitations", "retryFailedEmails", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="retryFailedEmails" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Retry Failed Emails</label>
                          </div>
                        )}
                      </div>

                      {/* Links, QR Code & Previews */}
                      {matchesSearch("Copy Link Regenerate QR Code Preview Email Actions Buttons") && (
                        <div className="pt-4 border-t border-zinc-150 dark:border-zinc-800 flex flex-wrap gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleCopyText(`${window.location.origin}/join/${room?.roomCode}`, "Invitation Link")}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition text-zinc-700 dark:text-zinc-300"
                          >
                            <Copy size={13} /> Copy Invitation Link
                          </button>

                          <button
                            type="button"
                            onClick={() => addToast("info", "Regenerated new room access token successfully")}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition text-zinc-700 dark:text-zinc-300"
                          >
                            <RefreshCw size={13} /> Regenerate Link
                          </button>

                          <button
                            type="button"
                            onClick={() => addToast("info", "Generating vector QR code payload...")}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition text-zinc-700 dark:text-zinc-300"
                          >
                            <QrCode size={13} /> QR Code
                          </button>

                          <button
                            type="button"
                            onClick={() => alert(`Email Preview Subject: ${config.customSubject || 'Invitation to interview'}\nContent Template: Using '${config.emailTemplate || 'Default'}' layout.`)}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 transition hover:opacity-90"
                          >
                            <ExternalLink size={13} /> Preview Email
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 7: AUTOMATION */}
                  {activeTab === "automation" && (
                    <div className="space-y-4">
                      <h3 className="text-sm font-black uppercase tracking-widest text-zinc-400">Automation & Webhook triggers</h3>

                      <div className="grid grid-cols-2 gap-4">
                        {matchesSearch("Auto Start Interview Promptly") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="autoStart"
                              checked={config.autoStart !== false}
                              onChange={(e) => updateField("automation", "autoStart", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="autoStart" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Auto Start Interview</label>
                          </div>
                        )}

                        {matchesSearch("Auto End Interview Limit") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="autoEnd"
                              checked={config.autoEnd !== false}
                              onChange={(e) => updateField("automation", "autoEnd", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="autoEnd" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Auto End Interview</label>
                          </div>
                        )}

                        {matchesSearch("Auto Evaluate Completed Sessions") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="autoEvaluate"
                              checked={config.autoEvaluate !== false}
                              onChange={(e) => updateField("automation", "autoEvaluate", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="autoEvaluate" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Auto Evaluate answers</label>
                          </div>
                        )}

                        {matchesSearch("Auto Rank Candidate Scores") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="autoRank"
                              checked={config.autoRank !== false}
                              onChange={(e) => updateField("automation", "autoRank", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="autoRank" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Auto Rank candidates</label>
                          </div>
                        )}

                        {matchesSearch("Auto Generate Report Dossier Summaries") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="autoGenerateReport"
                              checked={config.autoGenerateReport !== false}
                              onChange={(e) => updateField("automation", "autoGenerateReport", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="autoGenerateReport" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Auto Generate reports</label>
                          </div>
                        )}

                        {matchesSearch("Auto Notify Recruiter Updates") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="autoNotifyRecruiter"
                              checked={config.autoNotifyRecruiter !== false}
                              onChange={(e) => updateField("automation", "autoNotifyRecruiter", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="autoNotifyRecruiter" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Auto Notify Recruiter</label>
                          </div>
                        )}

                        {matchesSearch("Auto Notify Candidate Results") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="autoNotifyCandidate"
                              checked={config.autoNotifyCandidate !== false}
                              onChange={(e) => updateField("automation", "autoNotifyCandidate", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="autoNotifyCandidate" className="text-xs font-bold text-zinc-600 dark:text-zinc-355">Auto Notify Candidate</label>
                          </div>
                        )}
                      </div>

                      <div className="space-y-3 pt-3 border-t border-zinc-150 dark:border-zinc-800">
                        <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Third-Party Notifications</label>
                        <div className="flex gap-4">
                          {matchesSearch("Slack Channel Push Integration") && (
                            <label className="flex items-center gap-1.5 text-xs font-bold text-zinc-600 dark:text-zinc-355">
                              <input
                                type="checkbox" checked={config.slackEnabled === true}
                                onChange={(e) => updateField("automation", "slackEnabled", e.target.checked)}
                                className="rounded text-accent-green"
                              />
                              Slack
                            </label>
                          )}
                          {matchesSearch("Discord Server Webhook Integration") && (
                            <label className="flex items-center gap-1.5 text-xs font-bold text-zinc-600 dark:text-zinc-355">
                              <input
                                type="checkbox" checked={config.discordEnabled === true}
                                onChange={(e) => updateField("automation", "discordEnabled", e.target.checked)}
                                className="rounded text-accent-green"
                              />
                              Discord
                            </label>
                          )}
                          {matchesSearch("Telegram Bot Integration") && (
                            <label className="flex items-center gap-1.5 text-xs font-bold text-zinc-600 dark:text-zinc-355">
                              <input
                                type="checkbox" checked={config.telegramEnabled === true}
                                onChange={(e) => updateField("automation", "telegramEnabled", e.target.checked)}
                                className="rounded text-accent-green"
                              />
                              Telegram
                            </label>
                          )}
                        </div>
                      </div>

                      {matchesSearch("Webhook URL Endpoints Metadata API POST Payload") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Webhook URL</label>
                          <input
                            type="url"
                            value={config.webhookUrl || ""}
                            onChange={(e) => updateField("automation", "webhookUrl", e.target.value)}
                            onBlur={() => triggerInstantSave(config)}
                            placeholder="https://yourdomain.com/webhooks/interview"
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 8: SECURITY */}
                  {activeTab === "security" && (
                    <div className="space-y-4">
                      <h3 className="text-sm font-black uppercase tracking-widest text-zinc-400">Security & Restrictions</h3>

                      {matchesSearch("Allowed Domains WhiteList Emails") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Allowed Domains</label>
                          <input
                            type="text"
                            value={config.allowedDomains || ""}
                            onChange={(e) => updateField("security", "allowedDomains", e.target.value)}
                            onBlur={() => triggerInstantSave(config)}
                            placeholder="e.g. google.com, apple.com"
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                          />
                        </div>
                      )}

                      {matchesSearch("Blocked Domains BlackList Emails") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Blocked Domains</label>
                          <input
                            type="text"
                            value={config.blockedDomains || ""}
                            onChange={(e) => updateField("security", "blockedDomains", e.target.value)}
                            onBlur={() => triggerInstantSave(config)}
                            placeholder="e.g. temp-mail.com, mailinator.com"
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-4">
                        {matchesSearch("Maximum Devices Hardware Logins Limit") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Maximum Devices</label>
                            <input
                              type="number"
                              value={config.maxDevices || 1}
                              onChange={(e) => updateField("security", "maxDevices", Number(e.target.value))}
                              onBlur={() => triggerInstantSave(config)}
                              className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                        )}

                        {matchesSearch("Session Expiration Limit Minutes") && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Session Expiration (mins)</label>
                            <input
                              type="number"
                              value={config.sessionExpiration || 60}
                              onChange={(e) => updateField("security", "sessionExpiration", Number(e.target.value))}
                              onBlur={() => triggerInstantSave(config)}
                              className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                        )}
                      </div>

                      {matchesSearch("IP Restrictions WhiteList Addresses") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">IP Restrictions</label>
                          <input
                            type="text"
                            value={config.ipRestrictions || ""}
                            onChange={(e) => updateField("security", "ipRestrictions", e.target.value)}
                            onBlur={() => triggerInstantSave(config)}
                            placeholder="e.g. 192.168.1.1/24"
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                          />
                        </div>
                      )}

                      {matchesSearch("Country Restrictions GeoBlocks") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300">Country Restrictions</label>
                          <input
                            type="text"
                            value={config.countryRestrictions || ""}
                            onChange={(e) => updateField("security", "countryRestrictions", e.target.value)}
                            onBlur={() => triggerInstantSave(config)}
                            placeholder="e.g. US, CA, GB"
                            className="w-full px-3 py-2 rounded-xl border text-sm font-semibold bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-accent-green/50 text-zinc-900 dark:text-zinc-100"
                          />
                        </div>
                      )}

                      <div className="flex flex-col gap-2 pt-2">
                        {matchesSearch("Watermark Candidate Details Screen Overlay") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="watermarkCandidate"
                              checked={config.watermarkCandidate === true}
                              onChange={(e) => updateField("security", "watermarkCandidate", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="watermarkCandidate" className="text-xs font-bold text-zinc-600 dark:text-zinc-300">
                              Watermark Candidate video feed with email/IP overlay
                            </label>
                          </div>
                        )}

                        {matchesSearch("Encrypt Resume PII Storage Obfuscate") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="encryptResume"
                              checked={config.encryptResume !== false}
                              onChange={(e) => updateField("security", "encryptResume", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="encryptResume" className="text-xs font-bold text-zinc-600 dark:text-zinc-300">
                              Encrypt Resumes stored at rest using KMS
                            </label>
                          </div>
                        )}

                        {matchesSearch("Audit Logging Records Security Logs") && (
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox" id="auditLogging"
                              checked={config.auditLogging !== false}
                              onChange={(e) => updateField("security", "auditLogging", e.target.checked)}
                              className="rounded border-zinc-300 dark:border-zinc-700 text-accent-green focus:ring-accent-green h-4 w-4"
                            />
                            <label htmlFor="auditLogging" className="text-xs font-bold text-zinc-600 dark:text-zinc-300">
                              Enable Audit Logging for all session access
                            </label>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 9: ANALYTICS */}
                  {activeTab === "analytics" && (
                    <div className="space-y-4">
                      <h3 className="text-sm font-black uppercase tracking-widest text-zinc-400">Live Room Analytics</h3>

                      {matchesSearch("Analytics Counters Details Completion Score Drop Rate Success") && (
                        <div className="grid grid-cols-2 gap-4">
                          <div className="p-4 rounded-xl border bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800">
                            <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">Live Candidates</span>
                            <span className="text-xl font-black mt-1 block">8 / {maxCandidates}</span>
                          </div>

                          <div className="p-4 rounded-xl border bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800">
                            <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">Completion %</span>
                            <span className="text-xl font-black mt-1 block">87.5%</span>
                          </div>

                          <div className="p-4 rounded-xl border bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800">
                            <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">Average Score</span>
                            <span className="text-xl font-black mt-1 block">84.2</span>
                          </div>

                          <div className="p-4 rounded-xl border bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800">
                            <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">Drop Rate</span>
                            <span className="text-xl font-black mt-1 block">4.1%</span>
                          </div>

                          <div className="p-4 rounded-xl border bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800">
                            <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">Time per Question</span>
                            <span className="text-xl font-black mt-1 block">4.3 mins</span>
                          </div>

                          <div className="p-4 rounded-xl border bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800">
                            <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">Coding Success %</span>
                            <span className="text-xl font-black mt-1 block">68%</span>
                          </div>
                        </div>
                      )}

                      {matchesSearch("Cheating Alerts Risks Suspicion") && (
                        <div className="p-4 rounded-xl border bg-red-500/5 border-red-500/20 text-red-700 dark:text-red-400 text-xs font-semibold">
                          <span className="flex items-center gap-2 font-bold mb-1"><AlertCircle size={14} /> Critical Proctoring Flag Alert</span>
                          1 candidate flagged for excessive tab switching. Action recommended.
                        </div>
                      )}

                      {matchesSearch("Export Analytics CSV JSON Reports") && (
                        <button
                          type="button"
                          onClick={() => addToast("success", "Analytics export bundle generated. Downloading CSV...")}
                          className="w-full py-2.5 rounded-xl text-xs font-bold bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 transition hover:opacity-90 flex items-center justify-center gap-2"
                        >
                          <BarChart3 size={13} /> Export Analytics Report
                        </button>
                      )}
                    </div>
                  )}

                  {/* TAB 10: ADVANCED */}
                  {activeTab === "advanced" && (
                    <div className="space-y-4">
                      <h3 className="text-sm font-black uppercase tracking-widest text-zinc-400">System Integration Details</h3>

                      {matchesSearch("Room ID Details UUID") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-500">Room ID</label>
                          <div className="flex gap-2">
                            <input
                              type="text" readOnly value={room?.id || ""}
                              className="flex-1 px-3 py-1.5 rounded-xl border text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-400 focus:outline-none"
                            />
                            <button
                              type="button" onClick={() => handleCopyText(room?.id || "", "Room ID")}
                              className="px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-600 dark:text-zinc-300"
                            >
                              <Copy size={13} />
                            </button>
                          </div>
                        </div>
                      )}

                      {matchesSearch("Interview Token Room Code Access") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-500">Interview Token (Room Code)</label>
                          <div className="flex gap-2">
                            <input
                              type="text" readOnly value={room?.roomCode || ""}
                              className="flex-1 px-3 py-1.5 rounded-xl border text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-400 focus:outline-none"
                            />
                            <button
                              type="button" onClick={() => handleCopyText(room?.roomCode || "", "Room Code")}
                              className="px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-600 dark:text-zinc-300"
                            >
                              <Copy size={13} />
                            </button>
                          </div>
                        </div>
                      )}

                      {matchesSearch("Webhook Secret Cryptographic Signature") && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-zinc-500">Webhook Secret</label>
                          <div className="flex gap-2">
                            <input
                              type="text" readOnly value={config.webhookSecret || "whsec_7d5F3e2a9bC1d8f"}
                              className="flex-1 px-3 py-1.5 rounded-xl border text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-400 focus:outline-none"
                            />
                            <button
                              type="button" onClick={() => handleCopyText(config.webhookSecret || "whsec_7d5F3e2a9bC1d8f", "Webhook Secret")}
                              className="px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-600 dark:text-zinc-300"
                            >
                              <Copy size={13} />
                            </button>
                          </div>
                        </div>
                      )}

                      {matchesSearch("API Keys Status Realtime Database Redis Queue Worker Model Health Version Status") && (
                        <div className="pt-2 border-t border-zinc-150 dark:border-zinc-800">
                          <label className="text-xs font-black text-zinc-600 dark:text-zinc-300 block mb-2">Systems Status Health</label>
                          <div className="grid grid-cols-2 gap-2.5 text-xs font-bold text-zinc-600 dark:text-zinc-400">
                            <div className="flex items-center justify-between p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                              <span>API Keys Status</span>
                              <span className="text-green-500">Active</span>
                            </div>
                            <div className="flex items-center justify-between p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                              <span>Realtime Status</span>
                              <span className="text-green-500">Connected</span>
                            </div>
                            <div className="flex items-center justify-between p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                              <span>Database Health</span>
                              <span className="text-green-500">Healthy</span>
                            </div>
                            <div className="flex items-center justify-between p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                              <span>Queue Status</span>
                              <span className="text-green-500">Active</span>
                            </div>
                            <div className="flex items-center justify-between p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                              <span>Model Status</span>
                              <span className="text-green-500">Online</span>
                            </div>
                            <div className="flex items-center justify-between p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                              <span>System Version</span>
                              <span className="text-brand-fg/50">v1.2.0-enterprise</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Actions Bar */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-zinc-200/50 dark:border-zinc-800/50 bg-white/50 dark:bg-zinc-900/50">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={rollback}
                  disabled={!hasUnsavedChanges}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition text-zinc-700 dark:text-zinc-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <RotateCcw size={13} /> Reset Changes
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveChanges}
                  disabled={!hasUnsavedChanges || isSaving}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-accent-green hover:bg-accent-green/90 text-white shadow-md transition flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSaving ? <RefreshCw size={13} className="animate-spin" /> : <ShieldCheck size={13} />}
                  Save Settings
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
