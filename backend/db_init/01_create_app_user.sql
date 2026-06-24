-- Create the application database user that is subject to RLS
-- This script runs automatically when the PostgreSQL container is first initialized

DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'securetenant_app') THEN
        CREATE ROLE securetenant_app LOGIN PASSWORD 'AppUserSecurePass456!' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    END IF;
END $$;

-- Grant permissions on the public schema
GRANT USAGE ON SCHEMA public TO securetenant_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO securetenant_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO securetenant_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO securetenant_app;
