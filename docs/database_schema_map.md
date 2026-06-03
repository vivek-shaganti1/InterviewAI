# Database Schema Map

## Overview
This document outlines the core relational dependencies inside the Drizzle PostgreSQL schema for InterviewAI.

## Core Entities & Relationships

### 1. **Organizations (`organizations`)**
- 1:M with **Organization Members** (`organization_members`)
- 1:M with **Interview Rooms** (`interview_rooms`)
- 1:M with **Room Templates** (`room_templates`)

### 2. **Users & Authentication (`users`)**
- 1:1 with **Profiles** (`profiles`) for public candidate metrics
- 1:M with **Organization Members** to support multi-tenancy
- Represents both Candidates and Recruiters, differentiated by table relations and roles.

### 3. **Interview Rooms (`interview_rooms`)**
- Belongs to an Organization.
- 1:M with **Room Candidates** (`room_candidates`)
- Houses the configuration (`room_config`) dictating AI personas, strictness, and roles.

### 4. **Interview Sessions (`interview_sessions`)**
- 1:M with **Evaluation Reports** (`evaluation_reports`)
- 1:M with **Coding Submissions** (`coding_submissions`)
- 1:M with **Behavioral Telemetry** (`behavioral_telemetry`)
- Linked to a specific Candidate (`users.id`).

## Notes
The schema strictly leverages foreign keys with `onDelete: 'cascade'` where appropriate to ensure data consistency when removing organizations or candidate profiles.
