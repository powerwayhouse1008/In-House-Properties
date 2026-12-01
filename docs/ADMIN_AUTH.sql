-- Admin sign-in: only signed-in Supabase Auth users may change CMS data.
-- Run once in the Supabase SQL Editor AFTER creating at least one admin user
-- (Authentication → Users → Add user) and checking you can sign in at /admin-login.html.
--
-- The public site keeps reading published projects with the publishable key; only writes
-- (and reading drafts) move to the `authenticated` role.

-- 1) See the policies that exist today. Any INSERT / UPDATE / DELETE / ALL policy for `anon`
--    or `public` on cms_projects or storage.objects lets anyone with the public key edit data.
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where (schemaname = 'public' and tablename = 'cms_projects')
   or (schemaname = 'storage' and tablename = 'objects')
order by tablename, cmd;

-- 2) Drop those write policies by name, for example:
-- drop policy "anon can update projects" on public.cms_projects;
-- drop policy "anon upload media" on storage.objects;
-- Keep the SELECT policy that lets `anon` read published rows / public media.

-- 3) Signed-in admins: read everything (drafts too), create, edit and delete projects.
alter table public.cms_projects enable row level security;

drop policy if exists "admin read projects" on public.cms_projects;
create policy "admin read projects" on public.cms_projects
  for select to authenticated using (true);

drop policy if exists "admin insert projects" on public.cms_projects;
create policy "admin insert projects" on public.cms_projects
  for insert to authenticated with check (true);

drop policy if exists "admin update projects" on public.cms_projects;
create policy "admin update projects" on public.cms_projects
  for update to authenticated using (true) with check (true);

drop policy if exists "admin delete projects" on public.cms_projects;
create policy "admin delete projects" on public.cms_projects
  for delete to authenticated using (true);

-- 4) Media bucket: signed-in admins upload, replace and remove files.
drop policy if exists "admin read media" on storage.objects;
create policy "admin read media" on storage.objects
  for select to authenticated using (bucket_id = 'project-media');

drop policy if exists "admin upload media" on storage.objects;
create policy "admin upload media" on storage.objects
  for insert to authenticated with check (bucket_id = 'project-media');

drop policy if exists "admin update media" on storage.objects;
create policy "admin update media" on storage.objects
  for update to authenticated using (bucket_id = 'project-media') with check (bucket_id = 'project-media');

drop policy if exists "admin delete media" on storage.objects;
create policy "admin delete media" on storage.objects
  for delete to authenticated using (bucket_id = 'project-media');

-- 5) In Authentication → Sign In / Providers, turn OFF "Allow new users to sign up",
--    otherwise anyone could create an account and pass these policies.
