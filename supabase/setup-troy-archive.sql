-- One-shot, idempotent setup for Troy Parrott season match pages.
-- Run this in the SQL editor of the Troy Supabase project:
--   https://fsqqngkdwkhkfswgbtyz.supabase.co
--
-- Before running, replace the literal placeholder __WRITER_TOKEN_SHA256__
-- with the SHA-256 hex digest of TROY_ARCHIVE_WRITER_TOKEN.
-- The owner only pastes this finished script; they do not compute the hash.

create extension if not exists pgcrypto;

create table if not exists public.troy_match_archive (
  fixture_id bigint not null,
  kickoff_at timestamptz not null,
  slug text not null,
  record jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (fixture_id, kickoff_at)
);

create unique index if not exists troy_match_archive_slug_idx
  on public.troy_match_archive (slug);

create index if not exists troy_match_archive_kickoff_idx
  on public.troy_match_archive (kickoff_at desc);

alter table public.troy_match_archive enable row level security;

revoke all on table public.troy_match_archive from public, anon, authenticated;
grant select on table public.troy_match_archive to anon, authenticated;
grant select, insert, update, delete on table public.troy_match_archive to service_role;

drop policy if exists troy_match_archive_public_read on public.troy_match_archive;
create policy troy_match_archive_public_read
  on public.troy_match_archive
  for select
  to anon, authenticated
  using (true);

create table if not exists public.troy_archive_writer (
  id smallint primary key default 1,
  token_sha256 text not null,
  updated_at timestamptz not null default now(),
  constraint troy_archive_writer_singleton check (id = 1)
);

alter table public.troy_archive_writer enable row level security;
revoke all on table public.troy_archive_writer from public, anon, authenticated;
grant select, insert, update on table public.troy_archive_writer to service_role;

insert into public.troy_archive_writer (id, token_sha256)
values (1, '__WRITER_TOKEN_SHA256__')
on conflict (id) do update
  set token_sha256 = excluded.token_sha256,
      updated_at = now();

create or replace function public.upsert_troy_match_archive(p_token text, p_matches jsonb)
returns integer
language plpgsql
security definer
set search_path TO public, extensions
as $$
declare
  expected text;
  item jsonb;
  written integer := 0;
begin
  select token_sha256 into expected
    from public.troy_archive_writer
   where id = 1;

  if expected is null
     or expected = '__WRITER_TOKEN_SHA256__'
     or p_token is null
     or encode(digest(p_token, 'sha256'), 'hex') is distinct from expected then
    raise exception 'unauthorized';
  end if;

  if p_matches is null or jsonb_typeof(p_matches) <> 'array' then
    raise exception 'p_matches must be a JSON array';
  end if;

  for item in select value from jsonb_array_elements(p_matches)
  loop
    insert into public.troy_match_archive (fixture_id, kickoff_at, slug, record, updated_at)
    values (
      (item->>'id')::bigint,
      (item->>'kickoff')::timestamptz,
      item->>'slug',
      item,
      now()
    )
    on conflict (fixture_id, kickoff_at) do update
      set slug = excluded.slug,
          record = excluded.record,
          updated_at = now();
    written := written + 1;
  end loop;

  delete from public.troy_match_archive as archive
   where not exists (
     select 1
       from jsonb_array_elements(p_matches) as incoming
      where (incoming.value->>'id')::bigint = archive.fixture_id
        and (incoming.value->>'kickoff')::timestamptz = archive.kickoff_at
   )
   and not (
     coalesce(archive.record->>'trackedTeam', '') ~* '^(ireland|republic of ireland|ireland republic)$'
     or coalesce(archive.record->>'home', '') ~* '^(ireland|republic of ireland)$'
     or coalesce(archive.record->>'away', '') ~* '^(ireland|republic of ireland)$'
   );

  return written;
end;
$$;

revoke all on function public.upsert_troy_match_archive(text, jsonb) from public;
grant execute on function public.upsert_troy_match_archive(text, jsonb) to anon, authenticated, service_role;

comment on table public.troy_match_archive is
  'Cached completed Troy Parrott matches used for indexable /matches pages.';
