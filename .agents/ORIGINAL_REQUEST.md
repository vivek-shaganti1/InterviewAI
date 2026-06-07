# Original User Request

## Initial Request — 2026-06-04T17:16:48+05:30

# Teamwork Project Prompt — Draft

Simulate a real recruiter and candidate journey from signup to hiring decision and PDF report generation to identify any final launch blockers.

Working directory: `/Users/vivekshaganti/Desktop/Projects/ai-interview-prep`
Integrity mode: benchmark

## Requirements

### R1. Recruiter & Organization Flow
Simulate the recruiter signup flow, organization onboarding, and interview room creation. 
- Use realistic test accounts (e.g., `vivek+recruiter@gmail.com`).
- Do not bypass API logic.

### R2. Candidate Invitation & Verification
Simulate the candidate invitation flow, verify email delivery (via API/Logs), and perform token verification to simulate the candidate joining.
- Use realistic test accounts (e.g., `vivek+candidate@gmail.com`).

### R3. AI Interview & Coding Round
Simulate the candidate joining the interview, completing the AI interview (question generation, evaluation, follow-up), and completing the coding round (Judge0 execution, AI code review).

### R4. Reporting & Dashboard
Simulate the generation of the final evaluation, hiring decision, and PDF report. Verify that the recruiter dashboard can successfully display all generated data.

### R5. Database & Security Verification
Verify database integrity, Row-Level Security (RLS) enforcement, and multi-tenant isolation throughout the simulated flows.

### R6. Strict Validation Constraints
- **Do not** build new features.
- **Do not** create mock data (use the actual application APIs and flows).
- **Do not** insert fake organizations outside of the tested flow.
- **Do not** modify production data unless strictly necessary for the test.
- **Only** identify launch blockers and fix them immediately if they block the launch.

## Acceptance Criteria

### Verification & Reporting
- [ ] A final report is generated containing: Working features, Broken features, Security risks, Performance risks, and Launch readiness percentage.
- [ ] Every step of the validation includes proof (database query results, API response logs, or UI state proofs).
- [ ] Any defects identified that block the launch are fixed and verified.
- [ ] The simulation successfully completes an end-to-end run from recruiter signup to PDF report generation without critical failures.
