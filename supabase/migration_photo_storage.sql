-- Private bucket for diary, goods and profile photos.
--
-- HOW TO RUN: paste into the Supabase SQL Editor and Run. Safe to re-run.
-- Until it is run, uploads are refused and wait on the device.

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

-- Paths are <userId>/logs/..., <userId>/goods/... and <userId>/avatar/...
drop policy if exists "photos: owner manages own folder" on storage.objects;
create policy "photos: owner manages own folder" on storage.objects
  for all to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Accepted friends see match photos, matching who can read the diary itself.
drop policy if exists "photos: friends read match photos" on storage.objects;
create policy "photos: friends read match photos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'photos' and (storage.foldername(name))[2] = 'logs' and exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and ((f.requester_id = auth.uid() and f.addressee_id::text = (storage.foldername(name))[1])
          or (f.addressee_id = auth.uid() and f.requester_id::text = (storage.foldername(name))[1]))
    )
  );

-- Profile photos follow profile visibility: any request or friendship.
drop policy if exists "photos: linked users read avatars" on storage.objects;
create policy "photos: linked users read avatars" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'photos' and (storage.foldername(name))[2] = 'avatar' and exists (
      select 1 from public.friendships f
      where (f.requester_id = auth.uid() and f.addressee_id::text = (storage.foldername(name))[1])
         or (f.addressee_id = auth.uid() and f.requester_id::text = (storage.foldername(name))[1])
    )
  );

commit;
