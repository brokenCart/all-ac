-- all-AC: one row of progress per signed-in user.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

create table if not exists public.progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

-- Let signed-in users reach the table through the Data API (needed when the project doesn't grant
-- API access to new tables automatically). Signed-out visitors get nothing.
grant select, insert, update on public.progress to authenticated;
revoke all on public.progress from anon;

-- Row level security: each user can only see and change their own row.
alter table public.progress enable row level security;

create policy "read own progress" on public.progress
  for select using ((select auth.uid()) = user_id);

create policy "create own progress" on public.progress
  for insert with check ((select auth.uid()) = user_id);

create policy "update own progress" on public.progress
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
