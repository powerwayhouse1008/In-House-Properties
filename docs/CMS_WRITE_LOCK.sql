-- KHÓA QUYỀN GHI CMS: chỉ tài khoản admin mới được thêm / sửa / xóa dự án và ảnh, video.
-- Chạy toàn bộ file trong Supabase → SQL Editor. Chạy lại nhiều lần không sao.
--
-- Admin = user có app_metadata.role = 'admin'. api/admin-sync.js tự gắn nhãn này cho các tài khoản
-- khai báo trong Vercel; người dùng không tự sửa được app_metadata của mình.
-- "Đã đăng nhập" thôi là chưa đủ, vì ai cũng có thể tự đăng ký khi Supabase còn mở đăng ký.
--
-- Dùng policy RESTRICTIVE: chúng chặn được cả khi còn sót policy cũ cho phép ghi, nên không cần
-- biết tên hay xóa policy cũ. Không xóa dữ liệu, không đổi quyền đọc đang có.

begin;

create or replace function public.is_cms_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin'
$$;

grant execute on function public.is_cms_admin() to anon, authenticated;

-- 1) Bảng dự án -------------------------------------------------------------------------------
alter table public.cms_projects enable row level security;

-- Khách xem trang vẫn đọc được dự án đã công bố.
drop policy if exists "public read published projects" on public.cms_projects;
create policy "public read published projects" on public.cms_projects
  for select to anon, authenticated using (data ->> 'status' = 'Published');

-- Admin làm được mọi việc.
drop policy if exists "cms admin all projects" on public.cms_projects;
create policy "cms admin all projects" on public.cms_projects
  for all to authenticated using (public.is_cms_admin()) with check (public.is_cms_admin());

-- Không phải admin thì không ghi được, bất kể policy nào khác.
drop policy if exists "lock insert projects" on public.cms_projects;
create policy "lock insert projects" on public.cms_projects
  as restrictive for insert to anon, authenticated with check (public.is_cms_admin());

drop policy if exists "lock update projects" on public.cms_projects;
create policy "lock update projects" on public.cms_projects
  as restrictive for update to anon, authenticated
  using (public.is_cms_admin()) with check (public.is_cms_admin());

drop policy if exists "lock delete projects" on public.cms_projects;
create policy "lock delete projects" on public.cms_projects
  as restrictive for delete to anon, authenticated using (public.is_cms_admin());

-- 2) Kho ảnh / video (chỉ bucket project-media, bucket khác giữ nguyên) -------------------------
drop policy if exists "cms admin all media" on storage.objects;
create policy "cms admin all media" on storage.objects
  for all to authenticated
  using (bucket_id = 'project-media' and public.is_cms_admin())
  with check (bucket_id = 'project-media' and public.is_cms_admin());

drop policy if exists "lock insert media" on storage.objects;
create policy "lock insert media" on storage.objects
  as restrictive for insert to anon, authenticated
  with check (bucket_id <> 'project-media' or public.is_cms_admin());

drop policy if exists "lock update media" on storage.objects;
create policy "lock update media" on storage.objects
  as restrictive for update to anon, authenticated
  using (bucket_id <> 'project-media' or public.is_cms_admin())
  with check (bucket_id <> 'project-media' or public.is_cms_admin());

drop policy if exists "lock delete media" on storage.objects;
create policy "lock delete media" on storage.objects
  as restrictive for delete to anon, authenticated
  using (bucket_id <> 'project-media' or public.is_cms_admin());

commit;

-- 3) Kết quả hiện ra: danh sách user và ai là admin.
--    Nếu tài khoản của bạn có is_admin = false, xem mục 4.
select email, created_at, last_sign_in_at,
       coalesce(raw_app_meta_data ->> 'role', '') = 'admin' as is_admin
from auth.users
order by is_admin desc, created_at;

-- 4) CHỈ KHI CẦN: gắn quyền admin cho tài khoản tạo tay trong Supabase. Sửa email, bỏ dấu "--",
--    chạy riêng đoạn này, rồi đăng xuất và đăng nhập lại.
-- update auth.users
-- set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
-- where email = 'EMAIL-CUA-BAN';

-- 5) Muốn gỡ khóa: xóa các policy "lock ..." ở trên, ví dụ
-- drop policy "lock insert projects" on public.cms_projects;
