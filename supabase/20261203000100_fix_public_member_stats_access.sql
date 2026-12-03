-- Public homepage statistics without exposing private member records.
-- Applied to Supabase project simts-pw8-sumut.
create or replace view public.member_public_stats
with (security_invoker = false)
as
select
  organization_id,
  category::text as category,
  belt_level,
  gender,
  is_active,
  count(*)::bigint as member_count
from public.members
group by organization_id, category, belt_level, gender, is_active;

grant select on public.member_public_stats to anon, authenticated;

-- Public users must never read or mutate the private members table directly.
revoke all on table public.members from public, anon;
grant select, insert, update, delete on table public.members to authenticated;
