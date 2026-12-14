import React from "react";
import { db } from "@/lib/db/adapters/postgres";
import { candidateInvitations, roomCandidates, interviewRooms } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/ui/Navbar";
import BackgroundEffects from "@/components/ui/BackgroundEffects";
import { Calendar, CheckCircle, Clock, Video, FileText } from "lucide-react";

export default async function CandidatePortalPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user || user.user_metadata?.role !== 'candidate') {
    redirect("/login");
  }

  // Fetch pending invitations
  const pendingInvites = await db.select({
    id: candidateInvitations.id,
    roleName: interviewRooms.name,
    roomCode: interviewRooms.roomCode,
    expiresAt: candidateInvitations.expiresAt,
    token: candidateInvitations.token
  })
  .from(candidateInvitations)
  .leftJoin(interviewRooms, eq(candidateInvitations.roomId, interviewRooms.id))
  .where(eq(candidateInvitations.candidateEmail, user.email!));

  const activeInvites = pendingInvites.filter(i => !i.expiresAt || new Date(i.expiresAt) > new Date());

  // Fetch completed/active sessions
  const activeSessions = await db.select({
    id: roomCandidates.id,
    roleName: interviewRooms.name,
    status: roomCandidates.status,
    pipelineStatus: roomCandidates.pipelineStatus,
    joinedAt: roomCandidates.joinedAt
  })
  .from(roomCandidates)
  .leftJoin(interviewRooms, eq(roomCandidates.roomId, interviewRooms.id))
  .where(eq(roomCandidates.candidateEmail, user.email!));

  return (
    <main className="min-h-screen bg-brand-bg text-brand-fg flex flex-col relative">
      <BackgroundEffects />
      <Navbar />

      <div className="flex-1 p-6 z-10 relative mt-20 max-w-5xl mx-auto w-full">
        <h1 className="text-4xl font-black mb-2">Candidate Portal</h1>
        <p className="text-brand-fg/60 mb-10">Manage your interviews and track your application progress.</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Pending Invitations */}
          <div className="space-y-4">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Calendar className="text-accent-green" /> 
              Pending Interviews
            </h2>
            
            {activeInvites.length === 0 ? (
              <div className="glass-panel p-6 rounded-2xl border border-brand-fg/10 text-center opacity-70">
                <Clock className="w-8 h-8 mx-auto mb-3 opacity-50" />
                <p>No pending invitations found.</p>
              </div>
            ) : (
              activeInvites.map((invite) => (
                <div key={invite.id} className="glass-panel p-6 rounded-2xl border border-accent-green/30 bg-accent-green/5 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-4">
                    <span className="text-[10px] uppercase font-bold text-accent-green bg-accent-green/10 px-2 py-1 rounded-full">New Invite</span>
                  </div>
                  <h3 className="text-xl font-bold mb-1">{invite.roleName}</h3>
                  <p className="text-sm text-brand-fg/60 mb-6">Action required: Start your AI interview</p>
                  <Link 
                    href={`/join/${invite.roomCode}?token=${invite.token}`}
                    className="inline-flex items-center gap-2 bg-accent-green text-brand-bg px-4 py-2 rounded-lg font-bold text-sm hover:scale-105 transition-transform"
                  >
                    <Video className="w-4 h-4" /> Start Interview
                  </Link>
                </div>
              ))
            )}
          </div>

          {/* History */}
          <div className="space-y-4">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <CheckCircle className="text-accent-blue" /> 
              Interview History
            </h2>
            
            {activeSessions.length === 0 ? (
              <div className="glass-panel p-6 rounded-2xl border border-brand-fg/10 text-center opacity-70">
                <FileText className="w-8 h-8 mx-auto mb-3 opacity-50" />
                <p>You haven't completed any interviews yet.</p>
              </div>
            ) : (
              activeSessions.map((session) => (
                <div key={session.id} className="glass-panel p-6 rounded-2xl border border-brand-fg/10 flex justify-between items-center">
                  <div>
                    <h3 className="font-bold">{session.roleName}</h3>
                    {/* Candidates never see scores or the hiring team's decision:
                        only whether the process is still open. */}
                    <p className="text-xs text-brand-fg/50 mt-1">Status: {candidateFacingStatus(session.pipelineStatus)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

function candidateFacingStatus(pipelineStatus: string | null | undefined): string {
  const closed = ["rejected", "archived", "hired", "offered", "withdrawn"];
  if (pipelineStatus && closed.includes(pipelineStatus)) return "Closed: the hiring team will contact you";
  return "Under review";
}
