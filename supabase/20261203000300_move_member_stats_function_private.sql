-- Keep the aggregate implementation outside the exposed API schema.
-- The public view is SECURITY INVOKER and returns counts only.
create or replace function private.get_member_public_stats()
returns table (
  organization_id uuid,
  belt_level text,
  gender text,
  is_active boolean,
  member_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
     and current_setting('request.jwt.claim.role', true) is distinct from 'anon' then
    raise exception 'Not authorized';
  end if;

  return query
  select m.organization_id, m.belt_level, m.gender, m.is_active, count(*)::bigint
  from public.members as m
  group by m.organization_id, m.belt_level, m.gender, m.is_active;
end;
$$;

revoke all on function private.get_member_public_stats() from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.get_member_public_stats() to anon, authenticated;

drop function if exists public.get_member_public_stats();
create or replace view public.member_public_stats
with (security_invoker = true)
as
select * from private.get_member_public_stats();

grant select on public.member_public_stats to anon, authenticated;
