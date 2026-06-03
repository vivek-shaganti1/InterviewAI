# Route Protection & Authorization

## The Middleware Boundary
All route protection is centralized within `middleware.ts`. This ensures no private data leaks through layout hydration before a client-side auth check can occur. 

## Role Based Access Control (RBAC)
When a session is detected, `middleware.ts` extracts the user's `role` from the JWT metadata (`user.user_metadata.role`). 

### Protection Logic
1. **Recruiter / Admin Routes**: 
   - Path Prefix: `/enterprise`
   - Allowed Roles: `recruiter`, `admin`
   - Redirect if rejected: `/network/dashboard`
   
2. **Candidate Routes**:
   - Path Prefix: `/network/dashboard`
   - Allowed Roles: `candidate`
   - Redirect if rejected: `/enterprise/dashboard`

3. **Viral Demo Exemption**:
   - Path Prefix: `/demo/*`, `/join/*`, `/`
   - Allowed: ALL (including unauthenticated)
   - Reason: These routes are critical for product growth and must never be blocked by a login wall.
