# Local Development Auth Mode

## Overview
To prevent the Supabase Auth integration from breaking local development for engineers or reviewers who do not have `.env` keys, we have implemented a **Silent Bypass Middleware**.

## How It Works
If the `NEXT_PUBLIC_SUPABASE_URL` is missing, or set to `placeholder`, the `middleware.ts` automatically short-circuits the JWT validation step.

```typescript
  if (!isSupabaseConfigured) {
    // Local Dev / Demo Fallback Mode
    return NextResponse.next({ request });
  }
```

## Developer Experience (DX)
You can run `npm run dev` and navigate straight to `/dashboard` or `/enterprise/dashboard`. The middleware will allow the request through, and the frontend UI will gracefully render using placeholder state instead of throwing 401 Unauthorized errors.

This ensures the platform can still be demonstrated purely as a UI/UX prototype without requiring external database provisioning.
