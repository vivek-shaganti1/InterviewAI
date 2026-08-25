import "dotenv/config";

// This file previously hardcoded a live production Postgres superuser
// connection string as a fallback. That credential has been removed and must be
// rotated. Never reintroduce a credential literal here: this module is imported
// by scripts, so a fallback silently points local tooling at production.
if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL is not set. Configure it in .env.local (local) or your hosting provider's environment settings."
  );
}
