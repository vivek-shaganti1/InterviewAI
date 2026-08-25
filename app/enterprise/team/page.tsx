"use client";

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, UserPlus, Shield, MoreVertical, Search, CheckCircle2, Mail, Plus, DoorOpen } from 'lucide-react';
import Link from 'next/link';
import { getTeamData, inviteTeamMemberAction, removeTeamMemberAction, getEnterpriseUser, updateProfileNameAction } from '@/app/enterprise/actions/team';

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  joinedAt: string;
}

export default function TeamManagementPage() {
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('manager');
  const [inviteStatus, setInviteStatus] = useState<'idle'|'loading'|'success'>('idle');
  const [searchQuery, setSearchQuery] = useState("");
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);

  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  // Zeros, not 1/1: a failed load used to render "1 member, 1 admin" beside an
  // empty table, which looks like real (wrong) data.
  const [metrics, setMetrics] = useState({ totalMembers: 0, admins: 0, pendingInvites: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  
  const [generatedInviteLink, setGeneratedInviteLink] = useState('');
  const [emailDeliverySent, setEmailDeliverySent] = useState(true);
  const [copied, setCopied] = useState(false);

  const [currentUser, setCurrentUser] = useState<{ email: string; name: string } | null>(null);
  const [isEditProfileModalOpen, setIsEditProfileModalOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editStatus, setEditStatus] = useState<'idle' | 'loading' | 'success'>('idle');

  const handleRemove = async (memberId: string) => {
    if (!confirm("Are you sure you want to remove this team member?")) return;
    try {
      const res = await removeTeamMemberAction(memberId);
      if (res.success) {
        await fetchTeam();
        setActiveDropdownId(null);
      } else {
        alert(res.error || "Failed to remove team member.");
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  const fetchTeam = async () => {
    try {
      const res = await getTeamData();
      if (res.data) {
        setLoadError(null);
        setTeamMembers(res.data.members);
        setMetrics(res.data.metrics);
      } else {
        setLoadError(res.error || "Failed to load team members.");
        setTeamMembers([]);
        setMetrics({ totalMembers: 0, admins: 0, pendingInvites: 0 });
      }
    } catch (err: any) {
      console.error("Failed to load team members:", err);
      setLoadError(err?.message || "Failed to load team members.");
      setTeamMembers([]);
      setMetrics({ totalMembers: 0, admins: 0, pendingInvites: 0 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeam();
    async function loadCurrentUser() {
      try {
        const res = await getEnterpriseUser();
        if (res.data) {
          setCurrentUser({ email: res.data.email, name: res.data.name });
        }
      } catch (err) {
        console.error("Failed to load active user:", err);
      }
    }
    loadCurrentUser();
  }, []);

  const handleEditProfile = (member: TeamMember) => {
    setEditName(member.name);
    setIsEditProfileModalOpen(true);
    setActiveDropdownId(null);
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditStatus('loading');
    try {
      const res = await updateProfileNameAction(editName);
      if (res.success) {
        setEditStatus('success');
        await fetchTeam();
        if (currentUser) {
          setCurrentUser({ ...currentUser, name: editName });
        }
        setTimeout(() => {
          setIsEditProfileModalOpen(false);
          setEditStatus('idle');
        }, 1500);
      } else {
        alert(res.error || "Failed to update profile.");
        setEditStatus('idle');
      }
    } catch (err: any) {
      alert("Error: " + err.message);
      setEditStatus('idle');
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteStatus('loading');
    setGeneratedInviteLink('');
    setCopied(false);
    try {
      const res = await inviteTeamMemberAction(inviteEmail, inviteRole);
      if (res.success) {
        setGeneratedInviteLink(res.inviteLink || '');
        setEmailDeliverySent(!!res.emailSent);
        setInviteStatus('success');
        await fetchTeam();
      } else {
        alert(res.error || "Failed to send invitation.");
        setInviteStatus('idle');
      }
    } catch (err: any) {
      alert("Error: " + err.message);
      setInviteStatus('idle');
    }
  };

  const filteredMembers = teamMembers.filter((m) =>
    (m.name || m.email).toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <>
      <div className="p-8 max-w-7xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-brand-fg flex items-center gap-3">
              <Users className="w-8 h-8 text-accent-green" />
              Team Management
            </h1>
            <p className="text-brand-fg/60 mt-1 font-medium">Manage managers, admins, and organization roles.</p>
          </div>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setIsInviteModalOpen(true)}
            className="flex items-center gap-2 bg-brand-fg text-brand-bg px-5 py-3 rounded-xl font-bold text-sm shadow-lg hover:shadow-xl transition-all"
          >
            <UserPlus className="w-4 h-4" />
            Invite Member
          </motion.button>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass-panel p-6 rounded-2xl border-brand-fg/10">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-accent-green/10 rounded-xl">
                <Users className="w-6 h-6 text-accent-green" />
              </div>
              <div>
                <p className="text-sm font-bold text-brand-fg/50 uppercase tracking-wider">Total Members</p>
                <p className="text-2xl font-black mt-1">{metrics.totalMembers} <span className="text-sm text-brand-fg/40 font-medium normal-case">/ 20 seats</span></p>
              </div>
            </div>
          </div>
          <div className="glass-panel p-6 rounded-2xl border-brand-fg/10">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-500/10 rounded-xl">
                <Shield className="w-6 h-6 text-blue-500" />
              </div>
              <div>
                <p className="text-sm font-bold text-brand-fg/50 uppercase tracking-wider">Admins</p>
                <p className="text-2xl font-black mt-1">{metrics.admins}</p>
              </div>
            </div>
          </div>
          <div className="glass-panel p-6 rounded-2xl border-brand-fg/10">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-orange-500/10 rounded-xl">
                <Mail className="w-6 h-6 text-orange-500" />
              </div>
              <div>
                <p className="text-sm font-bold text-brand-fg/50 uppercase tracking-wider">Pending Invites</p>
                <p className="text-2xl font-black mt-1">{metrics.pendingInvites}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Team Table */}
        <div className="glass-panel rounded-2xl border border-brand-fg/10 overflow-hidden">
          <div className="p-4 border-b border-brand-fg/10 bg-brand-fg/[0.02] flex items-center justify-between">
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-fg/40" />
              <input 
                type="text" 
                placeholder="Search team..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-brand-bg border border-brand-fg/10 rounded-lg py-2 pl-9 pr-4 text-sm focus:outline-none focus:border-accent-green"
              />
            </div>
          </div>
          <div className="overflow-x-auto min-h-[240px]">
            {loading ? (
              <div className="p-12 text-center text-brand-fg/40 font-bold text-sm">
                Loading team members...
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-brand-fg/[0.02] border-b border-brand-fg/10 text-brand-fg/50 uppercase tracking-wider text-[11px] font-bold">
                  <tr>
                    <th className="px-6 py-4">Member</th>
                    <th className="px-6 py-4">Role</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Joined</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-fg/5">
                  {loadError ? (
                    <tr>
                      <td colSpan={5} className="p-12 text-center text-red-400 font-bold">
                        {loadError}
                      </td>
                    </tr>
                  ) : filteredMembers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-12 text-center text-brand-fg/30 font-bold">
                        No team members found.
                      </td>
                    </tr>
                  ) : (
                    filteredMembers.map((member) => (
                      <tr key={member.id} className="hover:bg-brand-fg/[0.02] transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-accent-green/20 text-accent-green flex items-center justify-center font-bold text-xs uppercase">
                              {member.name.charAt(0)}
                            </div>
                            <div>
                              <p className="font-bold">{member.name}</p>
                              <p className="text-brand-fg/50 text-xs">{member.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            member.role === 'admin' ? 'bg-purple-500/10 text-purple-500 border border-purple-500/20' :
                            'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                          }`}>
                            {member.role.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full ${member.status === 'active' ? 'bg-accent-green' : 'bg-orange-500'}`} />
                            <span className="capitalize font-medium text-brand-fg/70">{member.status}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-brand-fg/50 font-medium">
                          {new Date(member.joinedAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 text-right relative">
                          <button 
                            onClick={() => setActiveDropdownId(activeDropdownId === member.id ? null : member.id)}
                            className="p-2 hover:bg-brand-fg/5 rounded-lg transition-colors text-brand-fg/40 hover:text-brand-fg"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                          
                          {activeDropdownId === member.id && (
                            <>
                              <div 
                                className="fixed inset-0 z-10" 
                                onClick={() => setActiveDropdownId(null)}
                              />
                              <div className="absolute right-6 mt-1 w-36 bg-black border border-white/10 rounded-xl py-1.5 shadow-2xl z-20 text-left">
                                {member.email === currentUser?.email ? (
                                  <button
                                    onClick={() => handleEditProfile(member)}
                                    className="w-full px-4 py-2 text-xs font-bold text-accent-green hover:bg-white/5 transition-colors flex items-center gap-2"
                                  >
                                    Edit Profile
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleRemove(member.id)}
                                    className="w-full px-4 py-2 text-xs font-bold text-red-400 hover:bg-white/5 transition-colors flex items-center gap-2"
                                  >
                                    Remove Member
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Invite Modal */}
      <AnimatePresence>
        {isInviteModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsInviteModalOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-[#0a0a0a] border border-white/10 rounded-3xl p-8 z-50 shadow-2xl"
            >
              {inviteStatus === 'success' ? (
                <div className="flex flex-col items-center justify-center py-4 text-center">
                  <div className="w-16 h-16 bg-accent-green/10 rounded-full flex items-center justify-center mb-4">
                    <CheckCircle2 className="w-8 h-8 text-accent-green" />
                  </div>
                  <h3 className="text-xl font-bold mb-2">
                    {emailDeliverySent ? "Invitation Sent!" : "Invitation Created!"}
                  </h3>
                  <p className="text-white/50 text-sm mb-6">
                    {emailDeliverySent 
                      ? `An email invitation has been successfully sent to ${inviteEmail}.`
                      : `Email delivery failed or was skipped (API unconfigured/sandbox). You can copy the invitation link below and share it directly.`
                    }
                  </p>

                  {generatedInviteLink && (
                    <div className="w-full bg-white/5 border border-white/10 rounded-xl p-4 mb-6 text-left">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-1.5 block">
                        Invitation Link
                      </label>
                      <div className="flex gap-2 items-center">
                        <input
                          type="text"
                          readOnly
                          value={generatedInviteLink}
                          className="flex-1 bg-transparent border-none text-xs text-white/70 focus:outline-none truncate"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(generatedInviteLink);
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-accent-green text-black text-[11px] font-bold hover:bg-accent-emerald transition-colors shrink-0"
                        >
                          {copied ? "Copied!" : "Copy"}
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setIsInviteModalOpen(false);
                      setInviteStatus('idle');
                      setInviteEmail('');
                      setGeneratedInviteLink('');
                    }}
                    className="w-full py-3 rounded-xl font-bold text-sm bg-white/5 hover:bg-white/10 transition-colors"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={handleInvite}>
                  <div className="flex items-center gap-4 mb-6">
                    <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center border border-white/10">
                      <UserPlus className="w-6 h-6 text-accent-green" />
                    </div>
                    <div>
                      <h2 className="text-xl font-black">Invite Team Member</h2>
                      <p className="text-sm text-white/50">Send an email invitation.</p>
                    </div>
                  </div>

                  <div className="space-y-4 mb-8">
                    <div>
                      <label className="text-xs font-bold uppercase tracking-widest text-white/40 ml-1 mb-1.5 block">Email Address</label>
                      <input 
                        type="email" 
                        required
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="colleague@company.com"
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-accent-green transition-colors"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-widest text-white/40 ml-1 mb-1.5 block">Role</label>
                      <select 
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-accent-green transition-colors appearance-none"
                      >
                        <option value="manager">Manager (Standard)</option>
                        <option value="admin">Admin (Manage Team)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button 
                      type="button" 
                      onClick={() => setIsInviteModalOpen(false)}
                      className="flex-1 py-3 rounded-xl font-bold text-sm bg-white/5 hover:bg-white/10 transition-colors"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit" 
                      disabled={inviteStatus === 'loading'}
                      className="flex-1 py-3 rounded-xl font-bold text-sm bg-accent-green text-black hover:bg-accent-emerald transition-colors flex items-center justify-center"
                    >
                      {inviteStatus === 'loading' ? 'Sending...' : 'Send Invite'}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Edit Profile Modal */}
      <AnimatePresence>
        {isEditProfileModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsEditProfileModalOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-[#0a0a0a] border border-white/10 rounded-3xl p-8 z-50 shadow-2xl"
            >
              {editStatus === 'success' ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="w-16 h-16 bg-accent-green/10 rounded-full flex items-center justify-center mb-4">
                    <CheckCircle2 className="w-8 h-8 text-accent-green" />
                  </div>
                  <h3 className="text-xl font-bold mb-2">Profile Updated!</h3>
                  <p className="text-white/50 text-sm">Your profile name has been successfully updated.</p>
                </div>
              ) : (
                <form onSubmit={handleUpdateProfile}>
                  <div className="flex items-center gap-4 mb-6">
                    <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center border border-white/10">
                      <Users className="w-6 h-6 text-accent-green" />
                    </div>
                    <div>
                      <h2 className="text-xl font-black">Edit Profile</h2>
                      <p className="text-sm text-white/50">Update your manager name details.</p>
                    </div>
                  </div>

                  <div className="space-y-4 mb-8">
                    <div>
                      <label className="text-xs font-bold uppercase tracking-widest text-white/40 ml-1 mb-1.5 block">Full Name</label>
                      <input 
                        type="text" 
                        required
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Your Name"
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-accent-green transition-colors"
                      />
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button 
                      type="button" 
                      onClick={() => setIsEditProfileModalOpen(false)}
                      className="flex-1 py-3 rounded-xl font-bold text-sm bg-white/5 hover:bg-white/10 transition-colors"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit" 
                      disabled={editStatus === 'loading'}
                      className="flex-1 py-3 rounded-xl font-bold text-sm bg-accent-green text-black hover:bg-accent-emerald transition-colors flex items-center justify-center"
                    >
                      {editStatus === 'loading' ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

    </>
  );
}
