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

-- Account deletion: a signed-in user can delete their own account (and only theirs). Removing the
-- auth.users row also removes their progress row (on delete cascade above) and their sign-in
-- sessions. Runs as the function's owner because users can't touch auth.users themselves.
-- Added after the first release: on a project set up earlier, run just this block.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
