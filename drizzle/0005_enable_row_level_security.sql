-- 0005: row level security on every public table.
--
-- The app reads and writes through its own server connection (the table owner),
-- which row level security does not restrict. Nothing in the browser queries
-- these tables directly, so no policies are added: with RLS on and no policy,
-- the public API roles get nothing even if a grant is added by mistake later.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.relname);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t.relname);
  END LOOP;
END $$;
--> statement-breakpoint
-- Tables created later start closed as well.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
