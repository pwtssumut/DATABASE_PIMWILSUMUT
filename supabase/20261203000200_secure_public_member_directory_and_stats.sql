-- Use a narrow aggregate RPC for public dashboard counts.
-- Directory views run as the requesting role and only public member/referee columns
-- are granted to anon; private member details remain unavailable to visitors.
drop view if exists public.member_public_stats;

create or replace function public.get_member_public_stats()
returns table (
  organization_id uuid,
  belt_level text,
  gender text,
  is_active boolean,
  member_count bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.organization_id, m.belt_level, m.gender, m.is_active, count(*)::bigint
  from public.members as m
  group by m.organization_id, m.belt_level, m.gender, m.is_active;
$$;

revoke all on function public.get_member_public_stats() from public;
grant execute on function public.get_member_public_stats() to anon, authenticated;

alter view public.member_directory set (security_invoker = true);
alter view public.referee_directory set (security_invoker = true);

revoke all on table public.members from public, anon;
grant select (id, full_name, belt_level, photo_url, organization_id, is_active)
  on table public.members to anon;
grant select, insert, update, delete on table public.members to authenticated;

drop policy if exists "public can view active member public fields" on public.members;
create policy "public can view active member public fields"
  on public.members for select to anon
  using (is_active = true);

revoke all on table public.referees from public, anon;
grant select (id, full_name, authority_level, organization_id, photo_url, is_active)
  on table public.referees to anon;
