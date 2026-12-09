create table if not exists public.user_dashboards (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{"version":1,"metaByUrl":{},"manualJobs":[],"deletedManualUrls":{}}'::jsonb
);

alter table public.user_dashboards enable row level security;

revoke all on public.user_dashboards from anon;
grant select, insert, update, delete on public.user_dashboards to authenticated;

create policy "Users can read own dashboard"
  on public.user_dashboards for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own dashboard"
  on public.user_dashboards for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own dashboard"
  on public.user_dashboards for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own dashboard"
  on public.user_dashboards for delete to authenticated
  using ((select auth.uid()) = user_id);
