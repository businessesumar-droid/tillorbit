-- Account customization: profile photo + a store "location" link
-- (SPEC didn't cover this; Umar asked for it directly, see DECISIONS.md).
alter table profiles add column avatar_url text;
alter table stores add column location_url text;

-- Public bucket for profile photos — not sensitive, and showing them
-- around the app (sidebar, user menu) is simplest with a public URL
-- rather than minting signed URLs everywhere.
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

-- Anyone can view avatars (public bucket); a user can only write to
-- their own folder, named after their own user id.
create policy avatars_select on storage.objects
  for select using (bucket_id = 'avatars');

create policy avatars_insert_own on storage.objects
  for insert
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy avatars_update_own on storage.objects
  for update
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy avatars_delete_own on storage.objects
  for delete
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
