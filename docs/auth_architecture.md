# Authentication Architecture

## 1. Supabase Foundation
The authentication layer relies on `@supabase/supabase-js` and `@supabase/ssr` to implement secure, server-side rendered (SSR) session management in Next.js.

### Components
- `utils/supabase/client.ts`: The browser-side singleton for calling Supabase APIs from client components (e.g. `/login` forms).
- `utils/supabase/server.ts`: The server-side singleton for interacting with Supabase securely inside React Server Components and API Routes, ensuring cookie extraction is synchronous.
- `utils/supabase/middleware.ts`: Exports `updateSession()` which refreshes access tokens implicitly if expired and securely attaches updated cookies to the outbound `NextResponse`.

## 2. Authentication Flows
- **Login / Signup**: The UI is purely built in Next.js and interfaces with `supabase.auth.signInWithPassword()` and `supabase.auth.signUp()`.
- **OAuth Callback**: `app/auth/callback/route.ts` captures the code from Magic Links or Google Auth and trades it for a secure HttpOnly session cookie, before redirecting the user to `/dashboard`.
- **Session Expiry**: Next.js Middleware automatically refreshes JWTs in the background, making auth completely invisible to the user.
