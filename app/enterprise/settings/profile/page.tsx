"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  User, Lock, Bell, Building, Palette, Shield, 
  Save, CheckCircle2, Sliders, Users, Settings2, Sparkles, BrainCircuit, Activity, Eye, EyeOff
} from "lucide-react";
import { getEnterpriseUser } from "@/app/enterprise/actions/team";
import { updateProfileSettings, updateOrganizationSettings } from "@/app/enterprise/actions/settings";
import { createBrowserClient } from "@supabase/ssr";
import { ImageUpload } from "@/components/ui/ImageUpload";
import { TeamTab } from "./TeamTab";
import Link from "next/link";

const TIMEZONES = [
  "UTC", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles",
  "Europe/London", "Europe/Paris", "Asia/Kolkata", "Asia/Tokyo", "Australia/Sydney"
];

const INDUSTRIES = ["Technology", "Healthcare", "Finance", "Education", "Retail", "Manufacturing", "Other"];
const SIZES = ["1-10", "11-50", "51-200", "201-500", "501-1000", "1000+"];

const VALID_TABS = ["company", "profile", "ai", "notifications", "security", "team"] as const;

/** `?tab=branding` is the historical alias other pages link to. */
const TAB_ALIASES: Record<string, string> = { branding: "company", organization: "company" };

function resolveTab(raw: string | null): string {
  if (!raw) return "company";
  const normalized = TAB_ALIASES[raw] ?? raw;
  return (VALID_TABS as readonly string[]).includes(normalized) ? normalized : "company";
}

export default function EnterpriseControlCenter() {
  const [activeTab, setActiveTab] = useState("company");

  // Honour the `?tab=` deep link (e.g. the /enterprise/settings/organization
  // redirect sends `?tab=branding`), which was previously ignored entirely.
  // Read from location rather than useSearchParams so this page needs no
  // Suspense boundary.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = new URLSearchParams(window.location.search).get("tab");
    if (raw) setActiveTab(resolveTab(raw));
  }, []);

  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Profile Form
  const [fullName, setFullName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [bio, setBio] = useState("");
  const [linkedIn, setLinkedIn] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [timeZone, setTimeZone] = useState("UTC");

  // Organization Form
  const [orgName, setOrgName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [website, setWebsite] = useState("");
  const [industry, setIndustry] = useState("");
  const [companySize, setCompanySize] = useState("");
  const [description, setDescription] = useState("");
  const [brandColor, setBrandColor] = useState("#00FF87");

  // AI Configuration Form
  const [aiDifficulty, setAiDifficulty] = useState("Medium");
  const [aiStrictness, setAiStrictness] = useState(50);
  const [aiAntiCheat, setAiAntiCheat] = useState("High");
  const [weightTech, setWeightTech] = useState(50);
  const [weightComm, setWeightComm] = useState(25);
  const [weightArch, setWeightArch] = useState(25);

  // Notifications
  const [emailNotif, setEmailNotif] = useState(true);
  const [smsNotif, setSmsNotif] = useState(false);

  // Security
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  useEffect(() => {
    async function loadData() {
      try {
        const res = await getEnterpriseUser();
        if (res.data) {
          setProfile(res.data);
          
          // User states
          setFullName(res.data.fullName || res.data.name || "");
          setJobTitle(res.data.jobTitle || "");
          setBio(res.data.bio || "");
          setLinkedIn(res.data.linkedIn || "");
          setPhoneNumber(res.data.phoneNumber || "");
          setAvatarUrl(res.data.avatarUrl || "");
          setTimeZone(res.data.timeZone || "UTC");
          setEmailNotif(res.data.notificationPreferences?.email ?? true);
          setSmsNotif(res.data.notificationPreferences?.sms ?? false);

          // Org states
          if (res.data.organization) {
            const org = res.data.organization;
            setOrgName(org.name || "");
            setLogoUrl(org.logoUrl || "");
            setWebsite(org.website || "");
            setIndustry(org.industry || "");
            setCompanySize(org.companySize || "");
            setDescription(org.description || "");
            setBrandColor(org.brandColor || "#00FF87");
            
            if (org.aiConfiguration) {
              const aiConf = org.aiConfiguration as any;
              setAiDifficulty(aiConf.difficulty || "Medium");
              setAiStrictness(aiConf.strictness || 50);
              setAiAntiCheat(aiConf.antiCheat || "High");
              setWeightTech(aiConf.weights?.technical || 50);
              setWeightComm(aiConf.weights?.communication || 25);
              setWeightArch(aiConf.weights?.architecture || 25);
            }
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const triggerSuccess = (msg: string) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(null), 3000);
  };

  const saveProfile = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await updateProfileSettings({
        fullName, jobTitle, bio, linkedIn, phoneNumber, avatarUrl, timeZone,
        notificationPreferences: { email: emailNotif, sms: smsNotif }
      });
      if (!res.success) throw new Error(res.error);
      triggerSuccess("Profile updated successfully");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const saveOrganization = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await updateOrganizationSettings({
        name: orgName, logoUrl, website, industry, companySize, description, brandColor,
        aiConfiguration: { difficulty: aiDifficulty, strictness: aiStrictness, antiCheat: aiAntiCheat, weights: { technical: weightTech, communication: weightComm, architecture: weightArch } }
      });
      if (!res.success) throw new Error(res.error);
      triggerSuccess("Organization settings saved");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const saveSecurity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;
      setNewPassword("");
      setConfirmPassword("");
      triggerSuccess("Password updated securely");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { id: "company", label: "Company Branding", icon: Building },
    { id: "profile", label: "Recruiter Profile", icon: User },
    { id: "ai", label: "AI Configuration", icon: BrainCircuit },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "security", label: "Security Center", icon: Shield },
    { id: "team", label: "Team & Roles", icon: Users },
  ];

  if (loading) {
    return (
      <div className="flex flex-col lg:flex-row gap-8 max-w-7xl mx-auto pb-24">
        {/* Skeleton Sidebar */}
        <div className="lg:w-64 flex-shrink-0 animate-pulse">
          <div className="h-8 w-48 bg-zinc-200 dark:bg-white/10 rounded mb-6" />
          <div className="space-y-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-10 w-full bg-zinc-200 dark:bg-white/5 rounded-xl" />
            ))}
          </div>
        </div>
        {/* Skeleton Main Content */}
        <div className="flex-1 animate-pulse">
          <div className="h-64 w-full bg-zinc-200 dark:bg-white/5 rounded-3xl mb-8" />
          <div className="space-y-6">
            <div className="h-12 w-3/4 bg-zinc-200 dark:bg-white/5 rounded-xl" />
            <div className="h-12 w-full bg-zinc-200 dark:bg-white/5 rounded-xl" />
            <div className="h-32 w-full bg-zinc-200 dark:bg-white/5 rounded-xl" />
            <div className="h-12 w-1/2 bg-zinc-200 dark:bg-white/5 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-8 max-w-7xl mx-auto pb-24 text-brand-fg">
      {/* Sidebar Navigation */}
      <motion.aside 
        initial={{ opacity: 0, x: -20 }} 
        animate={{ opacity: 1, x: 0 }} 
        className="lg:w-64 flex-shrink-0"
      >
        <div className="sticky top-6">
          <div className="mb-8">
            <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
              <Settings2 className="text-accent-green" /> Control Center
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 font-semibold mt-1">Manage workspace & preferences</p>
          </div>

          <nav className="space-y-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all duration-300 ${
                    isActive 
                      ? "bg-accent-green text-black shadow-[0_0_20px_rgba(0,255,135,0.15)]" 
                      : "text-brand-fg/60 hover:text-brand-fg hover:bg-white/[0.03]"
                  }`}
                >
                  <Icon size={18} className={isActive ? "text-black" : "text-brand-fg/40"} />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </motion.aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0">
        <div className="relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="bg-[#FFFFFF] dark:bg-[#0A0A0A] rounded-3xl border border-[#E2E8F0] dark:border-[#222222] p-8 md:p-12 shadow-sm relative overflow-hidden"
            >
              {/* Background gradient blur */}
              

              {/* Status Banners */}
              <AnimatePresence>
                {error && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mb-6 overflow-hidden">
                    <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-semibold p-4 rounded-2xl flex items-center gap-2">
                      <Shield size={16} /> {error}
                    </div>
                  </motion.div>
                )}
                {success && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mb-6 overflow-hidden">
                    <div className="bg-accent-green/10 border border-accent-green/20 text-accent-green text-sm font-semibold p-4 rounded-2xl flex items-center gap-2">
                      <CheckCircle2 size={16} /> {success}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* TAB: COMPANY BRANDING */}
              {activeTab === "company" && (
                <form onSubmit={saveOrganization} className="space-y-8 relative z-10">
                  <div className="border-b border-[#E2E8F0] dark:border-[#222222] pb-6 mb-8">
                    <h2 className="text-2xl font-bold text-zinc-900 dark:text-white text-zinc-900 dark:text-white">Company Branding</h2>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Configure your organization's public presence.</p>
                  </div>
                  <div className="bg-white dark:bg-[#111111] border border-[#E2E8F0] dark:border-[#222222] rounded-2xl p-6 flex flex-col items-start shadow-sm">
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-white mb-1">Organization Logo</h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-6">PNG/JPG up to 5MB. This logo will appear on your candidate portals.</p>
                    <ImageUpload label="" bucket="logos" value={logoUrl} onChange={setLogoUrl} aspectRatio={1} />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <InputField label="Company Name" icon={Building} value={orgName} onChange={setOrgName} />
                    <InputField label="Website URL" icon={Building} value={website} onChange={setWebsite} placeholder="https://" />
                    
                    <SelectField label="Industry" value={industry} onChange={setIndustry} options={INDUSTRIES} />
                    <SelectField label="Company Size" value={companySize} onChange={setCompanySize} options={SIZES} />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 ml-1">Company Description</label>
                    <textarea 
                      value={description} onChange={(e) => setDescription(e.target.value)} rows={4}
                      className="w-full bg-white dark:bg-[#111111] border border-[#D1D5DB] dark:border-[#333333] rounded-xl p-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#00FF87] focus:border-transparent transition-all shadow-sm outline-none resize-none"
                    />
                  </div>

                  <div className="space-y-3">
                    <label className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 ml-1">Brand Accent Color</label>
                    <div className="flex items-center gap-4">
                      <input type="color" value={brandColor} onChange={(e) => setBrandColor(e.target.value)} className="w-12 h-12 rounded-xl cursor-pointer bg-transparent border-0 p-0" />
                      <div className="flex-1 h-12 rounded-xl flex items-center px-4 border border-brand-fg/10 dark:border-[#E2E8F0] dark:border-[#333333]" style={{ backgroundColor: brandColor + '20', color: brandColor }}>
                        <span className="font-mono text-sm font-bold">{brandColor.toUpperCase()}</span>
                      </div>
                    </div>
                  </div>

                  <SaveButton saving={saving} />
                </form>
              )}

              {/* TAB: RECRUITER PROFILE */}
              {activeTab === "profile" && (
                <form onSubmit={saveProfile} className="space-y-8 relative z-10">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#222222] pb-6">
                    <div>
                      <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Recruiter Profile</h2>
                      <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Manage your personal identity on the platform.</p>
                    </div>
                    <ImageUpload label="Profile Avatar" bucket="avatars" value={avatarUrl} onChange={setAvatarUrl} aspectRatio={1} />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <InputField label="Full Name" icon={User} value={fullName} onChange={setFullName} />
                    <InputField label="Job Title" icon={User} value={jobTitle} onChange={setJobTitle} />
                    <InputField label="LinkedIn URL" icon={User} value={linkedIn} onChange={setLinkedIn} />
                    <InputField label="Phone Number" icon={User} value={phoneNumber} onChange={setPhoneNumber} />
                    <SelectField label="Time Zone" value={timeZone} onChange={setTimeZone} options={TIMEZONES} />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 ml-1">Professional Bio</label>
                    <textarea 
                      value={bio} onChange={(e) => setBio(e.target.value)} rows={3}
                      className="w-full bg-white dark:bg-[#111111] border border-[#E2E8F0] dark:border-[#333333] rounded-2xl p-4 text-sm focus:border-accent-green/50 focus:bg-accent-green/5 transition-all outline-none resize-none"
                    />
                  </div>

                  <SaveButton saving={saving} />
                </form>
              )}

              {/* TAB: AI CONFIGURATION */}
              {activeTab === "ai" && (
                <form onSubmit={saveOrganization} className="space-y-8 relative z-10">
                  <div className="border-b border-[#E2E8F0] dark:border-[#222222] pb-6">
                    <h2 className="text-2xl font-bold text-zinc-900 dark:text-white flex items-center gap-2"><Sparkles className="text-accent-green" /> AI Interview Engine</h2>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Fine-tune the behavior of your autonomous interviewers globally.</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <SelectField label="Base Difficulty" value={aiDifficulty} onChange={setAiDifficulty} options={["Easy", "Medium", "Hard", "Expert"]} />
                    <SelectField label="Anti-Cheat Sensitivity" value={aiAntiCheat} onChange={setAiAntiCheat} options={["Low", "Medium", "High", "Paranoid"]} />
                  </div>

                  <div className="space-y-6 pt-4">
                    <SliderField label="AI Strictness (Forgiveness vs Pedantic)" value={aiStrictness} onChange={setAiStrictness} />
                    
                    <div className="p-6 rounded-2xl bg-white dark:bg-[#111111] border border-[#E2E8F0] dark:border-[#222222] space-y-6">
                      <h3 className="text-sm font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">Scoring Algorithm Weights</h3>
                      <SliderField label="Technical Accuracy Weight" value={weightTech} onChange={setWeightTech} />
                      <SliderField label="Communication Skill Weight" value={weightComm} onChange={setWeightComm} />
                      <SliderField label="Architecture/Design Weight" value={weightArch} onChange={setWeightArch} />
                      
                      {weightTech + weightComm + weightArch !== 100 && (
                        <p className="text-xs text-amber-400 flex items-center gap-1"><Shield size={12} /> Weights should ideally sum to 100% (Current: {weightTech + weightComm + weightArch}%)</p>
                      )}
                    </div>
                  </div>

                  <SaveButton saving={saving} />
                </form>
              )}

              {/* TAB: NOTIFICATIONS */}
              {activeTab === "notifications" && (
                <form onSubmit={saveProfile} className="space-y-8 relative z-10">
                  <div className="border-b border-[#E2E8F0] dark:border-[#222222] pb-6">
                    <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Notification Preferences</h2>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Control how you receive updates about candidates.</p>
                  </div>

                  <div className="space-y-4">
                    <ToggleCard 
                      title="Email Alerts" 
                      desc="Receive comprehensive interview reports via email immediately after completion."
                      checked={emailNotif} 
                      onChange={setEmailNotif} 
                    />
                    <ToggleCard 
                      title="SMS Notifications" 
                      desc="Get instant text messages for critical candidate status changes."
                      checked={smsNotif} 
                      onChange={setSmsNotif} 
                    />
                  </div>

                  <SaveButton saving={saving} />
                </form>
              )}

              {/* TAB: SECURITY */}
              {activeTab === "security" && (
                <form onSubmit={saveSecurity} className="space-y-8 relative z-10">
                  <div className="border-b border-[#E2E8F0] dark:border-[#222222] pb-6">
                    <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Security Center</h2>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Update your authentication credentials.</p>
                  </div>

                  <div className="space-y-4 max-w-md">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 ml-1">New Password</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-fg/40" />
                        <input
                          type={showPassword ? "text" : "password"}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full bg-white dark:bg-[#111111] border border-[#E2E8F0] dark:border-[#333333] rounded-xl py-3.5 pl-11 pr-12 text-sm focus:border-accent-green/50 outline-none transition-all"
                        />
                        <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-brand-fg/40 hover:text-white">
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 ml-1">Confirm Password</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-fg/40" />
                        <input
                          type={showPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full bg-brand-fg/[0.02] dark:bg-white dark:bg-[#111111] border border-brand-fg/10 dark:border-[#E2E8F0] dark:border-[#333333] rounded-xl py-3.5 pl-11 pr-12 text-sm focus:border-accent-green/50 outline-none transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  <SaveButton saving={saving} label="Update Password" />
                </form>
              )}

              {/* TAB: TEAM */}
              {activeTab === "team" && <TeamTab />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

// Helper Components
function InputField({ label, icon: Icon, value, onChange, placeholder }: any) {
  return (
    <div className="space-y-1.5">
      <label className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 ml-1">{label}</label>
      <div className="relative">
        <Icon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-fg/40" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-white dark:bg-[#111111] border border-[#D1D5DB] dark:border-[#333333] rounded-xl h-12 pl-11 pr-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#00FF87] focus:border-transparent transition-all shadow-sm"
        />
      </div>
    </div>
  );
}

function SelectField({ label, value, onChange, options }: any) {
  return (
    <div className="space-y-1.5">
      <label className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 ml-1">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-white dark:bg-[#111111] border border-[#D1D5DB] dark:border-[#333333] rounded-xl h-12 px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#00FF87] focus:border-transparent transition-all shadow-sm appearance-none"
      >
        <option value="" disabled>Select {label}</option>
        {options.map((opt: string) => <option key={opt} value={opt} className="bg-brand-bg text-brand-fg">{opt}</option>)}
      </select>
    </div>
  );
}

function SliderField({ label, value, onChange }: any) {
  return (
    <div className="space-y-3">
      <div className="flex justify-between items-end">
        <label className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 ml-1">{label}</label>
        <span className="text-xs font-mono font-bold text-accent-green">{value}%</span>
      </div>
      <input
        type="range" min="0" max="100" value={value} onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-accent-green h-2 bg-brand-fg/10 dark:bg-white/10 rounded-full appearance-none cursor-pointer"
      />
    </div>
  );
}

function ToggleCard({ title, desc, checked, onChange }: any) {
  return (
    <label className="flex items-center justify-between p-4 bg-brand-fg/[0.02] dark:bg-white dark:bg-[#111111] border border-brand-fg/10 dark:border-[#E2E8F0] dark:border-[#333333] rounded-2xl cursor-pointer hover:border-brand-fg/20 dark:hover:border-white/20 transition-all">
      <div>
        <div className="text-sm font-bold">{title}</div>
        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">{desc}</div>
      </div>
      <div className={`w-12 h-6 rounded-full transition-colors relative ${checked ? 'bg-accent-green' : 'bg-brand-fg/10 dark:bg-white/10'}`}>
        <motion.div layout className={`absolute top-1 w-4 h-4 rounded-full bg-white ${checked ? 'right-1 bg-black' : 'left-1'}`} />
      </div>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="hidden" />
    </label>
  );
}

function SaveButton({ saving, label = "Save Configuration" }: { saving: boolean, label?: string }) {
  return (
    <div className="flex justify-end pt-4">
      <button
        type="submit" disabled={saving}
        className="group relative flex items-center gap-2 bg-[#00D26A] hover:bg-[#00B95D] text-white font-bold px-8 h-12 rounded-xl text-sm transition-all shadow-sm disabled:opacity-50"
      >
        <Save size={16} className={saving ? "animate-spin" : ""} />
        {saving ? "Processing..." : label}
      </button>
    </div>
  );
}
