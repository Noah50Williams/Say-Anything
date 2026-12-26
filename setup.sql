-- Say Anything! starter database
-- Run this entire script in Supabase: SQL Editor > New query > Run.
-- Prototype permissions: room state is readable/writable by anonymous visitors.
-- Before public launch, replace these policies with server-side RPCs and stricter
-- authorization so clients cannot inspect private answers or alter scores.

create table if not exists public.games (
  code text primary key check (char_length(code) = 4),
  state jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.games enable row level security;

drop policy if exists "Anyone can read game rooms" on public.games;
create policy "Anyone can read game rooms"
on public.games for select to anon, authenticated using (true);

drop policy if exists "Anyone can create game rooms" on public.games;
create policy "Anyone can create game rooms"
on public.games for insert to anon, authenticated with check (true);

drop policy if exists "Anyone can update game rooms" on public.games;
create policy "Anyone can update game rooms"
on public.games for update to anon, authenticated using (true) with check (true);

alter table public.games replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.games;
exception when duplicate_object then null;
when undefined_object then null;
end $$;