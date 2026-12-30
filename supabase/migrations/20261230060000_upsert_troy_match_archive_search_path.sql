-- pgcrypto lives in the extensions schema. The archive writer hashes the
-- bearer token with digest(), so the function search_path must include
-- extensions as well as public. This records the live ALTER already applied
-- on the Troy Supabase project.

alter function public.upsert_troy_match_archive(text, jsonb) set search_path = public, extensions;
