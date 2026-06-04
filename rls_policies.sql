-- ════════════════════════════════════════════════════════════════
-- InterviewAI Enterprise - Zero-Trust RLS Policies (Sprint Update)
-- ════════════════════════════════════════════════════════════════

-- Enable RLS on all primary tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE interview_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE room_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE interview_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE candidate_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE replay_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_recordings ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluation_reports ENABLE ROW LEVEL SECURITY;

-- 1. Users
CREATE POLICY "Users can view and edit their own profiles" 
ON users FOR ALL 
USING (auth.uid() = id);

-- 2. Organizations
CREATE POLICY "Users can view their own organizations" 
ON organizations FOR SELECT 
USING (
    EXISTS (
        SELECT 1 FROM organization_members 
        WHERE organization_members.organization_id = organizations.id 
        AND organization_members.user_id = auth.uid()
    )
);

-- 3. Organization Members
CREATE POLICY "Users can view members in their org" 
ON organization_members FOR SELECT 
USING (
    EXISTS (
        SELECT 1 FROM organization_members om 
        WHERE om.organization_id = organization_members.organization_id 
        AND om.user_id = auth.uid()
    )
);

-- 4. Interview Rooms
CREATE POLICY "Recruiters access org rooms" 
ON interview_rooms FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM organization_members 
        WHERE organization_members.organization_id = interview_rooms.organization_id 
        AND organization_members.user_id = auth.uid()
    )
);

-- 5. Candidates & Invitations
CREATE POLICY "Recruiters access org candidates" 
ON room_candidates FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM organization_members 
        WHERE organization_members.organization_id = room_candidates.organization_id 
        AND organization_members.user_id = auth.uid()
    )
);

CREATE POLICY "Recruiters access org invitations" 
ON candidate_invitations FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM organization_members 
        WHERE organization_members.organization_id = candidate_invitations.organization_id 
        AND organization_members.user_id = auth.uid()
    )
);

-- Candidate Access (Bypass Org Check for their own data)
CREATE POLICY "Candidates can read their own invites"
ON candidate_invitations FOR SELECT
USING (candidate_email = auth.email());

CREATE POLICY "Candidates can read their own room status"
ON room_candidates FOR SELECT
USING (candidate_email = auth.email());

-- 6. Sessions, Telemetry & Recordings
CREATE POLICY "Recruiters access org sessions" 
ON interview_sessions FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM organization_members 
        WHERE organization_members.organization_id = interview_sessions.organization_id 
        AND organization_members.user_id = auth.uid()
    )
);

CREATE POLICY "Recruiters access org recordings" 
ON session_recordings FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM organization_members 
        WHERE organization_members.organization_id = session_recordings.organization_id 
        AND organization_members.user_id = auth.uid()
    )
);

CREATE POLICY "Recruiters access org telemetry" 
ON replay_events FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM organization_members 
        WHERE organization_members.organization_id = replay_events.organization_id 
        AND organization_members.user_id = auth.uid()
    )
);

CREATE POLICY "Recruiters access org reports" 
ON evaluation_reports FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM organization_members 
        WHERE organization_members.organization_id = evaluation_reports.organization_id 
        AND organization_members.user_id = auth.uid()
    )
);

-- Candidates must be able to write their own telemetry during the interview
CREATE POLICY "Candidates can insert replay events for their session"
ON replay_events FOR INSERT
WITH CHECK (
    EXISTS (
        SELECT 1 FROM interview_sessions
        WHERE interview_sessions.id = replay_events.session_id
        AND interview_sessions.candidate_email = auth.email()
    )
);

CREATE POLICY "Candidates can insert recordings for their session"
ON session_recordings FOR INSERT
WITH CHECK (
    EXISTS (
        SELECT 1 FROM interview_sessions
        WHERE interview_sessions.id = session_recordings.session_id
        AND interview_sessions.candidate_email = auth.email()
    )
);
