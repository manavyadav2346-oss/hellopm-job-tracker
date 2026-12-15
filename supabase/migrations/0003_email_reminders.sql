-- Preferences are private. Sending history is accessible only to the backend.
create table if not exists public.reminder_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade,
 frequency text not null default 'off' check (frequency in ('off','daily','weekly')),
 updated_at timestamptz not null default now()
);
alter table public.reminder_preferences enable row level security;
create policy "Read own reminder preferences" on public.reminder_preferences for select to authenticated using (auth.uid() = user_id);
create policy "Create own reminder preferences" on public.reminder_preferences for insert to authenticated with check (auth.uid() = user_id);
create policy "Update own reminder preferences" on public.reminder_preferences for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create table if not exists public.reminder_deliveries (
 user_id uuid not null references auth.users(id) on delete cascade,
 digest_date date not null,
 status text not null default 'attempted' check (status in ('attempted','accepted','failed')),
 created_at timestamptz not null default now(),
 primary key(user_id,digest_date)
);
alter table public.reminder_deliveries enable row level security;
-- No client policies: only the server service role can claim or update deliveries.
