-- Phase 7: SaaS Data Architecture for AI Interview Platform

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Organizations (Multi-tenant support)
CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    tier VARCHAR(50) DEFAULT 'Starter' -- 'Starter', 'Pro', 'Enterprise'
);

-- 2. Candidates
CREATE TABLE candidates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    resume_parsed_data JSONB, -- Stores 'CandidateIntelligence'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(org_id, email)
);

-- 3. Interviews
CREATE TABLE interviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    candidate_id UUID REFERENCES candidates(id) ON DELETE CASCADE,
    org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    job_description TEXT,
    blueprint JSONB, -- Stores 'InterviewBlueprint'
    status VARCHAR(50) DEFAULT 'Pending', -- 'Pending', 'In Progress', 'Completed', 'Evaluated'
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE
);

-- 4. Transcripts
CREATE TABLE transcripts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    interview_id UUID REFERENCES interviews(id) ON DELETE CASCADE,
    question_sequence INTEGER NOT NULL,
    interview_state VARCHAR(50) NOT NULL, -- 'WARMUP', 'TECHNICAL', etc.
    question_text TEXT NOT NULL,
    answer_text TEXT,
    evaluation_score JSONB, -- Stores 'EvaluationResult'
    video_timestamp_start INTEGER,
    video_timestamp_end INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Behavioral Telemetry
CREATE TABLE behavioral_telemetry (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    interview_id UUID REFERENCES interviews(id) ON DELETE CASCADE,
    timestamp INTEGER NOT NULL, -- Elapsed seconds
    focus_score INTEGER,
    stress_level INTEGER,
    cheating_risk INTEGER,
    metrics JSONB -- Raw blinks, tab switches, etc.
);

-- 6. Recruiter Reports
CREATE TABLE recruiter_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    interview_id UUID REFERENCES interviews(id) ON DELETE CASCADE UNIQUE,
    executive_summary TEXT,
    hiring_confidence INTEGER,
    recommendation VARCHAR(50), -- 'Strong Hire', 'Reject', etc.
    full_report JSONB, -- Stores 'RecruiterReport'
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for performance scale
CREATE INDEX idx_candidates_org ON candidates(org_id);
CREATE INDEX idx_interviews_candidate ON interviews(candidate_id);
CREATE INDEX idx_transcripts_interview ON transcripts(interview_id);
