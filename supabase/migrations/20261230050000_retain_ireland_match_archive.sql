-- Keep senior Republic of Ireland matches when the live archive writer
-- replaces the submitted season set. Club matches that are omitted can still
-- be deleted; Ireland records stay so their match pages survive a season roll.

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
