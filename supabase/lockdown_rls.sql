-- Shelby DSA — Owner-Only Supabase RLS Lock-Down
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- After running, disable public signups under Authentication -> Providers -> Email (or User Signups).

-- 1. Enable Row Level Security on all 6 tables
alter table public.settings enable row level security;
alter table public.topics enable row level security;
alter table public.patterns enable row level security;
alter table public.sub_patterns enable row level security;
alter table public.questions enable row level security;
alter table public.sunday_contests enable row level security;

-- 2. Revoke all access from unauthenticated anon role
revoke all on table public.settings from anon;
revoke all on table public.topics from anon;
revoke all on table public.patterns from anon;
revoke all on table public.sub_patterns from anon;
revoke all on table public.questions from anon;
revoke all on table public.sunday_contests from anon;

-- 3. Grant access to authenticated role
grant all on table public.settings to authenticated;
grant all on table public.topics to authenticated;
grant all on table public.patterns to authenticated;
grant all on table public.sub_patterns to authenticated;
grant all on table public.questions to authenticated;
grant all on table public.sunday_contests to authenticated;

-- 4. Drop existing policies if re-running, then create "Owner full access"
drop policy if exists "Owner full access" on public.settings;
create policy "Owner full access" on public.settings
  for all to authenticated using (true) with check (true);

drop policy if exists "Owner full access" on public.topics;
create policy "Owner full access" on public.topics
  for all to authenticated using (true) with check (true);

drop policy if exists "Owner full access" on public.patterns;
create policy "Owner full access" on public.patterns
  for all to authenticated using (true) with check (true);

drop policy if exists "Owner full access" on public.sub_patterns;
create policy "Owner full access" on public.sub_patterns
  for all to authenticated using (true) with check (true);

drop policy if exists "Owner full access" on public.questions;
create policy "Owner full access" on public.questions
  for all to authenticated using (true) with check (true);

drop policy if exists "Owner full access" on public.sunday_contests;
create policy "Owner full access" on public.sunday_contests
  for all to authenticated using (true) with check (true);
