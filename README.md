# InterviewAI

InterviewAI runs AI-led technical interviews. A recruiter creates a room for a role and invites candidates by email. AI agents ask questions and score the answers, and a person on the hiring team makes the decision.

Live site: https://interviewai.qzz.io

## What it does

- Adaptive questions based on the job description and earlier answers
- Spoken or typed answers, using the browser's own speech recognition
- A coding round in Python, JavaScript, Java and C++, run against test cases
- Gaze, tab-switch and paste signals, with short silent clips around flagged events
- A scored report with an AI recommendation, PDF export and a replay timeline
- Rooms, invitations, team roles and a decision audit trail for hiring teams

AI scores and integrity signals can be wrong. They are there to support a reviewer, not replace one.

## Stack

| Part | Used |
| --- | --- |
| App | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Database, sign-in, file storage | Supabase, with Drizzle ORM |
| AI | Groq (`openai/gpt-oss-120b`) |
| Code execution | Judge0 |
| Face and gaze tracking | MediaPipe, in the browser |
| Email | Resend |
| Rate limiting | Upstash Redis |
| Hosting | Vercel |

## Setup

```bash
git clone https://github.com/vivek-shaganti1/InterviewAI.git
cd InterviewAI
npm install
cp .env.example .env.local
npm run dev
```

Fill in `.env.local` before starting:

| Variable | For |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Address of the site, used in links |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase |
| `DATABASE_URL` | Postgres connection |
| `DB_PROVIDER` | Database adapter, normally `postgres` |
| `GROQ_API_KEY` | AI |
| `RESEND_API_KEY` | Email |
| `FOUNDER_NOTIFY_EMAIL` | Receives contact form messages and waitlist notices |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Rate limiting |
| `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST` | Analytics, optional |
| `NEXT_PUBLIC_SENTRY_DSN` | Error reports, optional |

The database schema is in `lib/db/schema.ts` and the migrations are in `drizzle/`.

## Tests and checks

```bash
npm test
npm run lint
npx tsc --noEmit
```

## Documentation

Product documentation is at [/docs](https://interviewai.qzz.io/docs). The files in the `docs/` folder are working notes from earlier stages and may be out of date.
