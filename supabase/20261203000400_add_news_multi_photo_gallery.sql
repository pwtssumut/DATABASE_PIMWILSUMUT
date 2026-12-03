alter table public.announcements
  add column if not exists gallery_urls text[] not null default '{}';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('news-gallery', 'news-gallery', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Super admins upload news gallery" on storage.objects;
create policy "Super admins upload news gallery"
on storage.objects for insert to authenticated
with check (bucket_id = 'news-gallery' and private.is_super_admin());

drop policy if exists "Super admins delete news gallery" on storage.objects;
create policy "Super admins delete news gallery"
on storage.objects for delete to authenticated
using (bucket_id = 'news-gallery' and private.is_super_admin());
