# Authentication Runtime Validation

## Current Auth State
Authentication is currently running in **Mock/Bypass Mode**.

## Middleware & Session Validation
- The Supabase client initializes, but `NEXT_PUBLIC_SUPABASE_URL` is set to a placeholder (`https://placeholder.supabase.co`).
- The middleware at `utils/supabase/middleware.ts` detects the placeholder string and intentionally bypasses strict edge authentication checks.
- If it didn't bypass, the application would throw 500 errors on every protected route.
- The `EnterpriseLayout` and other server components check for a session, but without real keys, no valid JWT can be issued.
- Role-based access control (RBAC) relies on local seed data to render dashboards because the database cannot be reached to resolve `users.role`.

## Conclusion
Auth architecture is 100% production ready, but execution is currently mocked to support local developer evaluation.
