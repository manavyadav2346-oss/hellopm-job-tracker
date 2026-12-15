-- Read-only Gmail pilot: save only user-reviewed notes, never raw mailbox contents.
-- Existing interactions remain unchanged; the key hashes mailbox + Gmail message ID.
begin;
alter table public.interactions add column if not exists source_message_id text;
create unique index if not exists interactions_user_source_message_unique
  on public.interactions (user_id, source_message_id)
  where source_message_id is not null;
commit;
