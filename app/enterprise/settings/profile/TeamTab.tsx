"use client";

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, UserPlus, Shield, MoreVertical, Search, CheckCircle2, Mail } from 'lucide-react';
import { getTeamData, inviteTeamMemberAction, removeTeamMemberAction } from '@/app/enterprise/actions/team';

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  joinedAt: string;
}

export function TeamTab() {
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [metrics, setMetrics] = useState({ totalMembers: 0, admins: 0, pendingInvites: 0 });
  const [loading, setLoading] = useState(true);
  
  const [searchQuery, setSearchQuery] = useState("");
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);

  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('manager');
  const [inviteStatus, setInviteStatus] = useState<'idle'|'loading'|'success'>('idle');

  const fetchTeam = async () => {
    try {
      const res = await getTeamData();
      if (res.data) {
        setTeamMembers(res.data.members);
        setMetrics(res.data.metrics);
      }
    } catch (err) {
      console.error("Failed to load team members:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeam();
  }, []);

  const handleRemove = async (memberId: string) => {
    const memberToRemove = teamMembers.find(m => m.id === memberId);
    if (memberToRemove?.role === 'admin' && metrics.admins <= 1) {
      alert("Cannot remove the last administrator. An organization must have at least one admin.");
      return;
    }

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

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteStatus('loading');
    try {
      const res = await inviteTeamMemberAction(inviteEmail, inviteRole);
      if (res.success) {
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
    <div className="space-y-8 relative z-10 text-brand-fg">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E2E8F0] dark:border-[#222222] pb-6">
        <div>
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Team Management</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Manage your admins, managers, and candidates.</p>
        </div>
        <button
          onClick={() => setIsInviteModalOpen(true)}
          className="flex items-center gap-2 bg-[#00D26A] hover:bg-[#00B95D] text-white px-5 py-2.5 rounded-xl font-bold text-sm transition-all shadow-sm"
        >
          <UserPlus className="w-4 h-4" />
          Invite Member
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white dark:bg-[#111111] border border-[#E2E8F0] dark:border-[#333333] p-6 rounded-2xl shadow-sm">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-accent-green/10 rounded-xl">
              <Users className="w-6 h-6 text-accent-green" />
            </div>
            <div>
              <p className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Total Members</p>
              <p className="text-2xl font-black mt-1 text-zinc-900 dark:text-white">{metrics.totalMembers}</p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-[#111111] border border-[#E2E8F0] dark:border-[#333333] p-6 rounded-2xl shadow-sm">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-blue-500/10 rounded-xl">
              <Shield className="w-6 h-6 text-blue-500" />
            </div>
            <div>
              <p className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Admins</p>
              <p className="text-2xl font-black mt-1 text-zinc-900 dark:text-white">{metrics.admins}</p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-[#111111] border border-[#E2E8F0] dark:border-[#333333] p-6 rounded-2xl shadow-sm">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-orange-500/10 rounded-xl">
              <Mail className="w-6 h-6 text-orange-500" />
            </div>
            <div>
              <p className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Pending Invites</p>
              <p className="text-2xl font-black mt-1 text-zinc-900 dark:text-white">{metrics.pendingInvites}</p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-[#111111] border border-[#E2E8F0] dark:border-[#333333] p-6 rounded-2xl shadow-sm">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-purple-500/10 rounded-xl">
              <Users className="w-6 h-6 text-purple-500" />
            </div>
            <div>
              <p className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Candidates</p>
              <p className="text-2xl font-black mt-1 text-zinc-900 dark:text-white">{(metrics as any).totalCandidates || 0}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#111111] rounded-2xl border border-[#E2E8F0] dark:border-[#333333] overflow-hidden shadow-sm">
        <div className="p-4 border-b border-[#E2E8F0] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#1A1A1A] flex items-center justify-between">
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
            <input 
              type="text" 
              placeholder="Search team..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white dark:bg-[#111111] border border-[#D1D5DB] dark:border-[#333333] rounded-lg h-10 pl-9 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#00FF87] focus:border-transparent transition-all shadow-sm"
            />
          </div>
        </div>
        
        <div className="overflow-x-auto min-h-[240px]">
          {loading ? (
            <div className="p-12 text-center text-zinc-500 dark:text-zinc-400 font-bold text-sm">
              Loading team members...
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8FAFC] dark:bg-[#1A1A1A] border-b border-[#E2E8F0] dark:border-[#333333] text-zinc-500 dark:text-zinc-400 uppercase tracking-wider text-[11px] font-bold">
                <tr>
                  <th className="px-6 py-4">Member</th>
                  <th className="px-6 py-4">Role</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Joined</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#333333]">
                {filteredMembers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-12 text-center text-zinc-400 dark:text-zinc-500 font-bold">
                      No team members found.
                    </td>
                  </tr>
                ) : (
                  filteredMembers.map((member) => (
                    <tr key={member.id} className="hover:bg-[#F8FAFC] dark:hover:bg-[#1A1A1A] transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-accent-green/20 text-accent-green flex items-center justify-center font-bold text-xs uppercase">
                            {member.name.charAt(0)}
                          </div>
                          <div>
                            <p className="font-bold text-zinc-900 dark:text-white">{member.name}</p>
                            <p className="text-zinc-500 dark:text-zinc-400 text-xs">{member.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          member.role === 'admin' ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400' :
                          member.role === 'manager' ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400' :
                          'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400'
                        }`}>
                          {member.role.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${member.status === 'active' ? 'bg-[#00D26A]' : 'bg-orange-500'}`} />
                          <span className="capitalize font-medium text-zinc-600 dark:text-zinc-300">{member.status}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400 font-medium">
                        {new Date(member.joinedAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-right relative">
                        {/* Only show the actions dropdown if this is NOT the last admin */}
                        {!(member.role === 'admin' && metrics.admins <= 1) ? (
                          <>
                            <button 
                              onClick={() => setActiveDropdownId(activeDropdownId === member.id ? null : member.id)}
                              className="p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                            
                            {activeDropdownId === member.id && (
                              <>
                                <div 
                                  className="fixed inset-0 z-10" 
                                  onClick={() => setActiveDropdownId(null)}
                                />
                                <div className="absolute right-6 mt-1 w-36 bg-white dark:bg-[#111111] border border-[#E2E8F0] dark:border-[#333333] rounded-xl py-1.5 shadow-xl z-20 text-left">
                                  <button
                                    onClick={() => handleRemove(member.id)}
                                    className="w-full px-4 py-2 text-xs font-bold text-red-500 hover:bg-black/5 dark:hover:bg-white/5 transition-colors flex items-center gap-2"
                                  >
                                    Remove Member
                                  </button>
                                </div>
                              </>
                            )}
                          </>
                        ) : (
                          <span className="text-[10px] uppercase font-bold text-zinc-400 dark:text-zinc-500 tracking-wider">Required</span>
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

      <AnimatePresence>
        {isInviteModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setIsInviteModalOpen(false)}
              className="fixed inset-0 bg-zinc-900/40 dark:bg-black/60 backdrop-blur-sm z-50"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-white dark:bg-[#111111] border border-[#E2E8F0] dark:border-[#333333] rounded-3xl p-8 z-50 shadow-2xl"
            >
              {inviteStatus === 'success' ? (
                <div className="flex flex-col items-center justify-center py-4 text-center">
                  <div className="w-16 h-16 bg-accent-green/10 rounded-full flex items-center justify-center mb-4">
                    <CheckCircle2 className="w-8 h-8 text-[#00D26A]" />
                  </div>
                  <h3 className="text-xl font-bold text-zinc-900 dark:text-white mb-2">Invitation Sent!</h3>
                  <p className="text-zinc-500 dark:text-zinc-400 text-sm mb-6">
                    An email invitation has been successfully sent to {inviteEmail}.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsInviteModalOpen(false);
                      setInviteStatus('idle');
                      setInviteEmail('');
                    }}
                    className="w-full py-3 rounded-xl font-bold text-sm bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-zinc-900 dark:text-white transition-colors"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={handleInvite}>
                  <div className="flex items-center gap-4 mb-6">
                    <div className="w-12 h-12 bg-black/5 dark:bg-white/5 rounded-2xl flex items-center justify-center border border-[#E2E8F0] dark:border-[#333333]">
                      <UserPlus className="w-6 h-6 text-[#00D26A]" />
                    </div>
                    <div>
                      <h2 className="text-xl font-black text-zinc-900 dark:text-white">Invite Team Member</h2>
                      <p className="text-sm text-zinc-500 dark:text-zinc-400">Send an email invitation.</p>
                    </div>
                  </div>

                  <div className="space-y-4 mb-8">
                    <div>
                      <label className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 ml-1 mb-1.5 block">Email Address</label>
                      <input 
                        type="email" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="colleague@company.com"
                        className="w-full bg-white dark:bg-[#1A1A1A] border border-[#D1D5DB] dark:border-[#333333] rounded-xl px-4 h-12 text-sm focus:outline-none focus:ring-2 focus:ring-[#00FF87] focus:border-transparent transition-all shadow-sm text-zinc-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 ml-1 mb-1.5 block">Role</label>
                      <select 
                        value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}
                        className="w-full bg-white dark:bg-[#1A1A1A] border border-[#D1D5DB] dark:border-[#333333] rounded-xl px-4 h-12 text-sm focus:outline-none focus:ring-2 focus:ring-[#00FF87] focus:border-transparent transition-all shadow-sm appearance-none text-zinc-900 dark:text-white"
                      >
                        <option value="manager">Manager</option>
                        <option value="admin">Admin</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button 
                      type="button" onClick={() => setIsInviteModalOpen(false)}
                      className="flex-1 h-12 rounded-xl font-bold text-sm bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-zinc-900 dark:text-white transition-colors"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit" disabled={inviteStatus === 'loading'}
                      className="flex-1 h-12 rounded-xl font-bold text-sm bg-[#00D26A] text-white hover:bg-[#00B95D] transition-colors flex items-center justify-center shadow-sm"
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
    </div>
  );
}
