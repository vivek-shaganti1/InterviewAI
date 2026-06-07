"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { User, Lock, Mail, Building, Bell, Calendar, Shield, Save, CheckCircle2 } from "lucide-react";
import { getEnterpriseUser } from "@/app/enterprise/actions/team";
import { updateProfileSettings } from "@/app/enterprise/actions/settings";
import { createBrowserClient } from "@supabase/ssr";

const AVATAR_PRESETS = [
  "from-pink-500 to-rose-500",
  "from-purple-500 to-indigo-500",
  "from-blue-500 to-cyan-500",
  "from-emerald-500 to-teal-500",
  "from-amber-500 to-orange-500",
  "from-violet-600 to-purple-800"
];

const TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Paris",
  "Asia/Kolkata",
  "Asia/Tokyo",
  "Australia/Sydney"
];

export default function ProfileSettingsPage() {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Profile fields state
  const [fullName, setFullName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [timeZone, setTimeZone] = useState("UTC");
  const [emailNotif, setEmailNotif] = useState(true);
  const [smsNotif, setSmsNotif] = useState(false);

  // Password fields state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  useEffect(() => {
    async function loadProfile() {
      try {
        const res = await getEnterpriseUser();
        if (res.data) {
          setProfile(res.data);
          setFullName(res.data.name);
          setAvatarUrl(res.data.avatarUrl || "");
          setTimeZone(res.data.timeZone || "UTC");
          setEmailNotif(res.data.notificationPreferences?.email ?? true);
          setSmsNotif(res.data.notificationPreferences?.sms ?? false);
        }
      } catch (err) {
        console.error("Failed to load profile settings:", err);
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const res = await updateProfileSettings({
        fullName,
        avatarUrl,
        timeZone,
        notificationPreferences: {
          email: emailNotif,
          sms: smsNotif
        }
      });

      if (!res.success) {
        throw new Error(res.error || "Failed to update profile settings.");
      }

      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setPasswordLoading(true);
    setPasswordError(null);
    setPasswordSuccess(false);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (updateError) throw updateError;

      setPasswordSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setPasswordSuccess(false), 3000);
    } catch (err: any) {
      setPasswordError(err.message || "Failed to update password.");
    } finally {
      setPasswordLoading(false);
    }
  };

  if (loading) {
    return <div className="p-12 text-brand-fg/50 animate-pulse font-mono">Loading Profile Settings...</div>;
  }

  if (!profile) {
    return <div className="p-12 text-red-400 font-mono">Failed to resolve authenticated profile details.</div>;
  }

  const userInitials = fullName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();

  const selectedPresetIdx = AVATAR_PRESETS.findIndex(p => avatarUrl === p);

  return (
    <div className="space-y-8 max-w-4xl pb-16">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <h1 className="text-3xl font-black tracking-tight">Profile Settings</h1>
        <p className="mt-1 text-sm text-brand-fg/60 font-semibold">
          Manage your enterprise recruiter profile details, notifications, and credentials.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        
        {/* Left Column: Avatar & Account Metadata Card */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ delay: 0.1 }}
          className="md:col-span-1 space-y-6"
        >
          <div className="glass-panel p-6 rounded-[24px] border border-brand-fg/5 text-center flex flex-col items-center">
            {/* Avatar Preview */}
            <div className={`h-24 w-24 rounded-3xl bg-gradient-to-br ${avatarUrl || "from-violet-600 to-purple-800"} flex items-center justify-center text-3xl font-black text-white shadow-lg`}>
              {userInitials || "U"}
            </div>
            
            <h3 className="mt-4 font-bold text-lg">{fullName || "Recruiter"}</h3>
            <p className="text-xs text-brand-fg/50 font-semibold">{profile.email}</p>

            <div className="mt-6 w-full divide-y divide-brand-fg/5 text-left text-xs space-y-3 pt-3">
              <div className="flex items-center justify-between py-2.5">
                <span className="text-brand-fg/40 font-bold uppercase tracking-wider">Role</span>
                <span className="flex items-center gap-1 font-semibold text-accent-green bg-accent-green/10 px-2.5 py-0.5 rounded-full border border-accent-green/20">
                  <Shield size={10} /> {profile.role}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-brand-fg/40 font-bold uppercase tracking-wider">Company</span>
                <span className="font-semibold text-brand-fg/80">{profile.organization?.name || "No Organization"}</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-brand-fg/40 font-bold uppercase tracking-wider">Joined</span>
                <span className="font-semibold text-brand-fg/80">{profile.joinedAt}</span>
              </div>
            </div>
          </div>

          {/* Quick Gradients Selector Card */}
          <div className="glass-panel p-6 rounded-[24px] border border-brand-fg/5">
            <h4 className="text-xs font-bold uppercase tracking-widest text-brand-fg/50 mb-3 ml-1">Theme Gradient</h4>
            <div className="grid grid-cols-3 gap-2">
              {AVATAR_PRESETS.map((preset, idx) => (
                <button
                  key={preset}
                  onClick={() => setAvatarUrl(preset)}
                  className={`h-12 rounded-xl bg-gradient-to-br ${preset} border-2 transition-all ${
                    avatarUrl === preset ? 'border-accent-green scale-105 shadow-md' : 'border-transparent hover:scale-102'
                  }`}
                />
              ))}
            </div>
          </div>
        </motion.div>

        {/* Right Column: Editing Form & Password Forms */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ delay: 0.15 }}
          className="md:col-span-2 space-y-6"
        >
          {/* General Form */}
          <div className="glass-panel p-6 md:p-8 rounded-[24px] border border-brand-fg/5">
            <h2 className="text-lg font-bold flex items-center gap-2 mb-6">
              <User size={18} className="text-accent-green" /> Profile Credentials
            </h2>

            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-widest text-brand-fg/50 ml-1">Recruiter Name</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-fg/40" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                      className="w-full bg-brand-fg/[0.02] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-sm font-medium focus:outline-none focus:border-accent-green/50 focus:bg-accent-green/5 transition-all duration-300"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-widest text-brand-fg/50 ml-1">Time Zone</label>
                  <select
                    value={timeZone}
                    onChange={(e) => setTimeZone(e.target.value)}
                    className="w-full bg-brand-fg/[0.02] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 rounded-xl py-3.5 px-4 text-sm font-medium focus:outline-none focus:border-accent-green/50 focus:bg-accent-green/5 transition-all duration-300"
                  >
                    {TIMEZONES.map(tz => <option key={tz} value={tz}>{tz}</option>)}
                  </select>
                </div>
              </div>

              {/* Notification Preferences */}
              <div className="space-y-3 pt-3 border-t border-brand-fg/5">
                <h3 className="text-xs font-bold uppercase tracking-widest text-brand-fg/50 flex items-center gap-1.5">
                  <Bell size={13} /> Notification Subscriptions
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex items-center justify-between p-3.5 bg-brand-fg/[0.02] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 rounded-xl cursor-pointer">
                    <div>
                      <div className="text-sm font-bold">Email Alerts</div>
                      <div className="text-[10px] text-brand-fg/50">Receive report summaries via email</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={emailNotif}
                      onChange={(e) => setEmailNotif(e.target.checked)}
                      className="h-4 w-4 accent-accent-green cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between p-3.5 bg-brand-fg/[0.02] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 rounded-xl cursor-pointer">
                    <div>
                      <div className="text-sm font-bold">SMS Notifications</div>
                      <div className="text-[10px] text-brand-fg/50">SMS logs for candidate statuses</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={smsNotif}
                      onChange={(e) => setSmsNotif(e.target.checked)}
                      className="h-4 w-4 accent-accent-green cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {error && (
                <div className="text-xs font-semibold text-red-400 bg-red-400/10 border border-red-400/20 rounded-xl p-3 text-center">
                  {error}
                </div>
              )}

              {success && (
                <div className="text-xs font-semibold text-accent-green bg-accent-green/10 border border-accent-green/20 rounded-xl p-3 text-center flex items-center justify-center gap-2">
                  <CheckCircle2 size={16} /> Changes saved successfully!
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 bg-brand-fg text-brand-bg hover:opacity-90 font-bold px-6 py-3.5 rounded-xl text-sm transition-all"
                >
                  <Save size={16} /> {saving ? "Saving..." : "Save Settings"}
                </button>
              </div>
            </form>
          </div>

          {/* Password Security Form */}
          <div className="glass-panel p-6 md:p-8 rounded-[24px] border border-brand-fg/5">
            <h2 className="text-lg font-bold flex items-center gap-2 mb-6">
              <Lock size={18} className="text-accent-green" /> Password Credentials
            </h2>

            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-widest text-brand-fg/50 ml-1">New Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-fg/40" />
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      minLength={6}
                      placeholder="••••••••"
                      className="w-full bg-brand-fg/[0.02] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-sm font-medium focus:outline-none focus:border-accent-green/50 focus:bg-accent-green/5 transition-all duration-300"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-widest text-brand-fg/50 ml-1">Confirm New Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-fg/40" />
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      minLength={6}
                      placeholder="••••••••"
                      className="w-full bg-brand-fg/[0.02] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-sm font-medium focus:outline-none focus:border-accent-green/50 focus:bg-accent-green/5 transition-all duration-300"
                    />
                  </div>
                </div>
              </div>

              {passwordError && (
                <div className="text-xs font-semibold text-red-400 bg-red-400/10 border border-red-400/20 rounded-xl p-3 text-center">
                  {passwordError}
                </div>
              )}

              {passwordSuccess && (
                <div className="text-xs font-semibold text-accent-green bg-accent-green/10 border border-accent-green/20 rounded-xl p-3 text-center flex items-center justify-center gap-2">
                  <CheckCircle2 size={16} /> Password updated successfully!
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="flex items-center gap-2 bg-brand-fg text-brand-bg hover:opacity-90 font-bold px-6 py-3.5 rounded-xl text-sm transition-all"
                >
                  {passwordLoading ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
