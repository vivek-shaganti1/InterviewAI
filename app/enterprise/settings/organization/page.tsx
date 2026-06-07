"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Building2, Users, ShieldAlert, Shield, Save, CheckCircle2, UserCheck, Clock } from "lucide-react";
import { getEnterpriseUser, getTeamData } from "@/app/enterprise/actions/team";
import { updateOrganizationSettings } from "@/app/enterprise/actions/settings";

export default function OrganizationSettingsPage() {
  const [profile, setProfile] = useState<any>(null);
  const [teamData, setTeamData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [companyName, setCompanyName] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        const userRes = await getEnterpriseUser();
        if (userRes.data) {
          setProfile(userRes.data);
          setCompanyName(userRes.data.organization?.name || "");
          
          // Only load team if they have admin access to avoid errors
          const roleUpper = userRes.data.role.toLowerCase();
          if (roleUpper === "owner" || roleUpper === "admin" || roleUpper === "org admin" || roleUpper === "super admin") {
            const teamRes = await getTeamData();
            if (teamRes.data) {
              setTeamData(teamRes.data);
            }
          }
        }
      } catch (err) {
        console.error("Failed to load organization settings:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const res = await updateOrganizationSettings({
        name: companyName
      });

      if (!res.success) {
        throw new Error(res.error || "Failed to update organization settings.");
      }

      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-12 text-brand-fg/50 animate-pulse font-mono">Loading Organization Settings...</div>;
  }

  if (!profile) {
    return <div className="p-12 text-red-400 font-mono">Failed to resolve organization profile context.</div>;
  }

  // Authorize: Only Owner or Admin roles allowed
  const roleLower = profile.role.toLowerCase();
  const isAuthorized = roleLower === "owner" || roleLower === "admin" || roleLower === "org admin" || roleLower === "super admin";

  if (!isAuthorized) {
    return (
      <div className="max-w-md mx-auto mt-16 text-center space-y-6">
        <div className="glass-panel p-8 rounded-[32px] border border-red-500/20 shadow-2xl bg-brand-bg/60 backdrop-blur-3xl flex flex-col items-center">
          <div className="w-16 h-16 bg-red-500/10 border border-red-500/20 rounded-full flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(239,68,68,0.2)]">
            <ShieldAlert className="w-8 h-8 text-red-400" />
          </div>
          <h2 className="text-xl font-black tracking-tight text-brand-fg">Access Denied</h2>
          <p className="text-xs text-brand-fg/60 font-semibold mt-2 max-w-xs leading-relaxed">
            Organization Settings can only be modified by the organization **Owner** or **Administrators**. Your current role is **{profile.role}**.
          </p>
        </div>
      </div>
    );
  }

  const members = teamData?.members || [];

  return (
    <div className="space-y-8 max-w-4xl pb-16">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <h1 className="text-3xl font-black tracking-tight">Organization Profile</h1>
        <p className="mt-1 text-sm text-brand-fg/60 font-semibold">
          Modify your team's company branding profile and view organizational recruiters.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Left Column: Branding Settings */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ delay: 0.1 }}
          className="md:col-span-1"
        >
          <div className="glass-panel p-6 rounded-[24px] border border-brand-fg/5 space-y-5">
            <h2 className="text-sm font-bold uppercase tracking-widest text-brand-fg/50 flex items-center gap-1.5">
              <Building2 size={14} className="text-accent-green" /> Company Settings
            </h2>

            <form onSubmit={handleSaveOrg} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-brand-fg/40 ml-1">Company Name</label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  required
                  placeholder="Acme AI Corp"
                  className="w-full bg-brand-fg/[0.02] dark:bg-white/[0.02] border border-brand-fg/10 dark:border-white/10 rounded-xl py-3 px-4 text-sm font-medium focus:outline-none focus:border-accent-green/50 focus:bg-accent-green/5 transition-all duration-300"
                />
              </div>

              {error && (
                <div className="text-xs font-semibold text-red-400 bg-red-400/10 border border-red-400/20 rounded-xl p-3 text-center">
                  {error}
                </div>
              )}

              {success && (
                <div className="text-xs font-semibold text-accent-green bg-accent-green/10 border border-accent-green/20 rounded-xl p-3 text-center flex items-center justify-center gap-2">
                  <CheckCircle2 size={16} /> Brand saved!
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full flex items-center justify-center gap-2 bg-brand-fg text-brand-bg hover:opacity-90 font-bold py-3 rounded-xl text-sm transition-all"
              >
                <Save size={14} /> {saving ? "Saving..." : "Save Branding"}
              </button>
            </form>
          </div>
        </motion.div>

        {/* Right Column: Member Overview */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ delay: 0.15 }}
          className="md:col-span-2 space-y-6"
        >
          <div className="glass-panel p-6 md:p-8 rounded-[24px] border border-brand-fg/5 space-y-6">
            <h2 className="text-lg font-bold flex items-center gap-2 border-b border-brand-fg/5 pb-4">
              <Users size={18} className="text-accent-green" /> Team Members ({members.length})
            </h2>

            <div className="space-y-3">
              {members.length === 0 ? (
                <div className="text-center py-8 text-brand-fg/30 font-medium text-sm">
                  No registered members found in your workspace.
                </div>
              ) : (
                members.map((member: any) => {
                  const initials = member.name
                    .split(" ")
                    .map((n: string) => n[0])
                    .join("")
                    .substring(0, 2)
                    .toUpperCase();

                  const isPending = member.status === "pending";

                  return (
                    <div 
                      key={member.id}
                      className="flex items-center justify-between p-4 bg-brand-fg/[0.01] dark:bg-white/[0.01] border border-brand-fg/5 rounded-2xl hover:bg-brand-fg/[0.03] transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`h-10 w-10 rounded-xl bg-gradient-to-br ${isPending ? 'from-zinc-600 to-zinc-800' : 'from-indigo-500 to-purple-600'} flex items-center justify-center text-xs font-black text-white`}>
                          {initials || "P"}
                        </div>
                        <div>
                          <div className="text-sm font-bold flex items-center gap-2">
                            {member.name}
                            {isPending ? (
                              <span className="flex items-center gap-0.5 text-[9px] font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                                <Clock size={8} /> Pending
                              </span>
                            ) : (
                              <span className="flex items-center gap-0.5 text-[9px] font-bold text-accent-green bg-accent-green/10 border border-accent-green/20 px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                                <UserCheck size={8} /> Active
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-brand-fg/40 font-semibold">{member.email}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs font-semibold text-brand-fg/60">
                        <Shield size={12} className="text-accent-green" />
                        {member.role.replace(/\b\w/g, (c: string) => c.toUpperCase())}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
