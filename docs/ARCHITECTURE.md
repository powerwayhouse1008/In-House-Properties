# Powerway In-House Properties — Architecture

## 1. Quy tắc bắt buộc

- Không tạo thêm bản sao như `*-v2.html`, `*-v3.html`, `*-new.html` hoặc homepage phụ.
- Mặc định mọi thay đổi là **additive**: chỉ thêm hoặc chỉnh đúng phần được yêu cầu; không thay toàn bộ file.
- Trước khi sửa phải đọc cấu trúc hiện tại, giữ nguyên section, dữ liệu, liên kết, ngôn ngữ và chức năng đang có.
- Không dùng cách xóa file rồi tạo lại file khác cho một thay đổi nhỏ.
- Nếu cần thay đổi kiến trúc lớn, phải báo rõ phần nào sẽ bị ảnh hưởng trước khi thực hiện.
- Sửa đúng file canonical được ghi trong tài liệu này.
- Giữ nguyên luồng liên kết: **Trang chủ → Dự án → Căn hộ**.
- Tên dự án là dữ liệu public; mã căn là dữ liệu nội bộ CMS và không được hiển thị trên public.
- Mọi trang public phải dùng cùng hệ thống dark / gold, header, language switcher và footer.
- Mọi thay đổi phải kiểm tra cả desktop, mobile và 5 ngôn ngữ trước khi push.

## 2. Các file canonical

| Khu vực | File duy nhất | Vai trò |
|---|---|---|
| Trang chủ | `dist/index.html` | Hero, danh sách dự án, project dossiers full-screen, căn hộ, liên hệ |
| Trang dự án | `dist/project.html` | Thông tin dự án + căn hộ đang chọn (`?unit=`), danh sách căn hộ thuộc dự án, xuất Zumen |
| Ngôn ngữ public | `dist/site-i18n.js` | Ngôn ngữ chung (`powerway-lang`), dữ liệu mẫu 5 ngôn ngữ cho index / residence-public |
| Ngôn ngữ admin | `dist/admin-ui-i18n.js` | Từ điển giao diện admin, tự thêm nút đổi ngôn ngữ cho trang chưa có |
| Mục nổi bật / xem trước | `dist/story.js` | Dùng chung cho `project.html` và `residence-public.html`: các mục nổi bật (overlay / split), bản xem trước `?preview=1`, kiểm tra công bố |
| Zumen | `dist/zumen.html` | Bản in / PDF của một căn hộ, 5 ngôn ngữ qua `?lang=` |
| Trang căn hộ public | `dist/residence-public.html` | Nội dung riêng của một căn hộ; không hiển thị mã căn |
| Admin chính | `dist/admin-v3.html` | Dashboard: danh sách dự án / căn hộ đồng bộ từ Supabase (`admin-supabase-sync.js`); route `/admin` |
| Trình sửa dự án | `dist/admin-project-editor.html` | Tạo / sửa dự án, căn hộ, media, dịch nội dung |
| Đăng nhập | `dist/admin-login.html` | Đăng nhập email + mật khẩu bằng Supabase Auth, rồi quay lại trang `?next=` (mặc định `admin-v3.html`) |
| Tài khoản admin | `api/admin-sync.js` | Đồng bộ tài khoản từ biến môi trường Vercel sang Supabase Auth |
| Chặn trang admin | `dist/admin-auth.js` | Nạp trong `<head>` của mọi trang admin; chưa đăng nhập thì chuyển tới `admin-login.html`; thêm nút Đăng xuất |
| Tài khoản cũ/hỗ trợ | `dist/admin-accounts.html` | Chỉ giữ nếu cần tương thích; không tạo dashboard mới |
| Redirect tương thích | `dist/admin.html`, `dist/admin-project.html`, `dist/residence.html`, `dist/residence-detail.html`, `dist/residence-premium.html` | Chỉ chuyển hướng tới file canonical; không thêm nội dung |
| Server local | `dist/server.js` | Chạy local (`node dist/server.js`); mô phỏng rewrite của Vercel và `/api/supabase-config` từ biến môi trường |
| Dịch tự động | `api/translate-project.js`, `api/_translate-core.js` | Dịch dự án / căn sang 5 ngôn ngữ với bộ nhớ dịch; xem mục 8 |
| Hosting | `vercel.json` | Output duy nhất là `dist/`; không thêm rewrite phụ nếu không cần |

## 3. Sơ đồ liên kết public

```text
dist/index.html
  ├── #projects                  danh sách dự án
  ├── #dossiers                  từng dự án dạng full-screen
  │     └── project.html?project=<project-slug>[&unit=<internal-code>]
│           ├── residence-public.html?unit=…&project=…   (danh sách căn hộ)
│           └── zumen.html?project=…&unit=…&lang=…       (xuất Zumen)
  ├── #homes                     danh sách căn hộ
  │     └── residence-public.html?unit=<internal-code>&project=<project-slug>
  └── #contact                   form/liên hệ
```

### Quy tắc hiển thị

- `index.html`: hiển thị tên dự án, mô tả, thông tin tổng quan và căn hộ public; không hiển thị mã căn.
- `project.html`: dùng một ảnh/video bìa chung của dự án; hiển thị các căn hộ con với tiêu đề public, diện tích, loại căn và giá.
- `residence-public.html`: hiển thị nội dung, ảnh, video, mặt bằng và thông tin riêng của căn hộ; không hiển thị mã căn.
- Mã căn chỉ dùng trong URL nội bộ/public data lookup và khu vực admin; không render ra giao diện public.

## 4. Sơ đồ dữ liệu

```text
Project
  id / slug                  bắt buộc, duy nhất
  name                      tên hiển thị
  location                  khu vực
  coverImage                ảnh bìa dùng chung
  projectVideo.mp4          video dự án
  projectVideo.webm         video dự án dự phòng
  description               mô tả chung
  scale / floors / homes    thông tin tổng quan
  status                    draft | review | published | hidden
  homes[]                   danh sách căn hộ thuộc dự án

Home / Residence
  code                      bắt buộc, chỉ nội bộ
  projectId                 bắt buộc, liên kết về Project
  publicTitle               tiêu đề hiển thị public
  layout                    loại căn
  size                      diện tích
  floor                     tầng
  direction                 hướng
  price                     giá
  description               nội dung riêng
  images[]                  ảnh riêng căn hộ
  video.mp4 / video.webm    video riêng căn hộ
  status                    draft | review | published | hidden
```

## 5. Sơ đồ admin

```text
admin-v3.html (/admin)
  └── admin-project-editor.html
        ├── Projects
        │     ├── Tạo dự án
        │     │     ├── thông tin chung
        │     │     ├── ảnh bìa / gallery
        │     │     ├── video MP4 / WebM
        │     │     └── căn hộ đầu tiên
        │     ├── Edit project
        │     └── Open project
        │           ├── Add home
        │           ├── Edit home
        │           └── Copy home → bản Draft mới
        └── Accounts & permissions
              ├── Super Admin     viết · duyệt · đăng
              ├── Editor          viết · gửi duyệt
              ├── Reviewer        duyệt · đăng
              └── Viewer          chỉ xem
```

## 6. Quy trình trạng thái

```text
Draft → Needs review → Published
  └────────────────────────────→ Hidden
```

- Editor được tạo/sửa và gửi duyệt.
- Reviewer kiểm tra nội dung, ảnh, video, giá và liên kết dự án/căn hộ.
- Super Admin có toàn quyền.
- Viewer không được sửa hoặc đăng.
- Copy căn hộ luôn tạo bản mới ở trạng thái `Draft` và phải có mã căn mới.

## 7. Công bố, mục nổi bật và xem trước

- `status: 'Published'` giữ cho dòng `cms_projects` đọc được bằng key công khai (RLS); việc hiện/ẩn ngoài trang công khai do công tắc `public` (dự án và từng căn) quyết định. `public: false` → không hiện ở trang chủ, trang dự án, trang căn hộ.
- Media: `hero` = ảnh/video bìa đầu trang (một cái mỗi dự án / mỗi căn); `featured` = mục nổi bật, mỗi mục là một phần có tiêu đề lớn, chọn được nhiều; layout `overlay` (media làm nền) hoặc `split` (media một bên). Media không nổi bật nằm trong bộ sưu tập dưới mục nổi bật phía trên. Dữ liệu mới có `flagsVersion: 2`.
- Nút "Xem trước" trong admin ghi bản nháp vào `localStorage['powerway-preview']` và mở trang với `?preview=1`; trang không có `?preview=1` không bao giờ dùng bản nháp.
- Admin lưu bằng `update` cho dự án đã có (key công khai được update, không được insert).

## 8. Dịch tự động

- Nút "Dịch tự động 5 ngôn ngữ" trong admin lưu dự án rồi gọi `/api/translate-project` lần lượt cho phần dự án và từng căn (model `claude-haiku-5-5`).
- Bản gốc giữ ở trường chính (ngôn ngữ nguồn lưu ở `data.sourceLang`); bản dịch ở `obj.i18n[lang][field]`; `obj.i18n._src[field]` = sha1 bản gốc, nên chỉ trường có nội dung gốc thay đổi mới được dịch lại.
- Bộ nhớ dịch `translation_memory` (mỗi câu × ngôn ngữ một dòng, dùng chung mọi dự án) và thuật ngữ `translation_glossary`: tạo bằng `docs/TRANSLATION_MEMORY.sql`. Bản dịch có sẵn (EN/ZH từ đối tác) được nạp vào bộ nhớ với `origin = import`; dòng `human` luôn được ưu tiên.
- Biến môi trường Vercel: `ANTHROPIC_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `TRANSLATE_ADMIN_KEY` (mã admin nhập một lần, lưu trong trình duyệt).
- Trang công khai chọn `i18n[lang]`; VI/KO chưa có bản dịch thì hiện EN, sau đó là bản gốc.

## 9. Đăng nhập admin

- Tài khoản admin khai báo trong biến môi trường Vercel: `ADMIN_EMAIL` + `ADMIN_PASSWORD`, thêm nhiều tài khoản bằng `ADMIN_ACCOUNTS` (`email:mật-khẩu`, mỗi dòng một tài khoản). Cần thêm `SUPABASE_SERVICE_ROLE_KEY`. Sửa biến xong phải Redeploy.
- Mỗi lần đăng nhập, trang login gọi `/api/admin-sync` (`api/admin-sync.js`) để tạo / đổi mật khẩu / xóa user Supabase Auth cho khớp với Vercel, rồi mới đăng nhập bằng Supabase. Chỉ user có `app_metadata.source = vercel` bị thay đổi.
- Vẫn có thể tạo user trực tiếp trong Supabase → Authentication → Users; tắt "Allow new users to sign up".
- Mọi trang admin mới phải có `<script src="admin-auth.js"></script>` ngay sau `<title>`.
- `admin-auth.js` chỉ ẩn giao diện; dữ liệu được bảo vệ bằng RLS trong `docs/ADMIN_AUTH.sql` (chỉ `authenticated` được ghi `cms_projects` và bucket `project-media`).
- Trang `admin-accounts.html` vẫn là prototype lưu local, chưa tạo user Supabase thật.

## 10. Video và hình ảnh

- Video public dùng `muted`, `loop`, `playsinline`, `preload="none"`.
- `IntersectionObserver` tải video khi sắp vào viewport và pause khi ra khỏi viewport.
- Luôn có poster ảnh phía sau video.
- Project dùng media chung; Home dùng media riêng.
- Không hard-code thêm media ở nhiều trang; dữ liệu media phải thuộc Project hoặc Home tương ứng.

## 11. Vercel và kiểm tra sau sửa

`vercel.json` phải giữ:

```json
{
  "version": 2,
  "buildCommand": null,
  "outputDirectory": "dist",
  "rewrites": [
    { "source": "/admin", "destination": "/admin-v3.html" },
    { "source": "/admin-project.html", "destination": "/admin-project-editor.html" }
  ]
}
```

Sau mỗi lần sửa:

1. Kiểm tra `git status` và chỉ có file đúng phạm vi.
2. Kiểm tra link `/`, `/project.html`, `/residence-public.html`, `/zumen.html`, `/admin-v3.html`.
3. Kiểm tra desktop/mobile.
4. Kiểm tra VI / JA / EN / KO / 中文.
5. Kiểm tra không lộ mã căn trên public.
6. Commit mô tả đúng thay đổi rồi mới push `main`.

