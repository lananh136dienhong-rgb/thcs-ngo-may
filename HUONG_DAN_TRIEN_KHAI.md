# Hướng dẫn triển khai – Hệ thống quản lý nhiệm vụ THCS Ngô Mây

Kiến trúc: **thuần Google + Cloudflare Pages**, đăng nhập bằng Google.

```
Trình duyệt (website trên Cloudflare Pages)
   │  index.html nạp: config.js → api.js → app.js
   │  app.js gọi API.call('tên hành động', dữ liệu)
   ▼
POST https://script.google.com/macros/s/.../exec          (Apps Script web app, chạy dưới quyền chủ sở hữu)
   │  Code.gs  doPost()  ─ nhận yêu cầu, khóa khi ghi
   │  Auth.gs            ─ xác minh đăng nhập Google, kiểm tra phiên
   │  Api.gs / Docs.gs   ─ xử lý nghiệp vụ, kiểm tra quyền từng thao tác
   │  Db.gs              ─ đọc/ghi theo tên cột
   ▼
Google Sheets (dữ liệu)      Google Drive (văn bản, tài liệu giao, file nộp)
 – chỉ chủ sở hữu mở được     – chỉ chủ sở hữu mở được
```

## 0. Cấu trúc thư mục

```
thcs-ngo-may/
├─ backend/                 ← dán vào Google Apps Script
│   ├─ appsscript.json      cấu hình: múi giờ, quyền, kiểu triển khai
│   ├─ Code.gs              điểm vào doPost, hằng số, hàm tiện ích
│   ├─ Auth.gs              đăng nhập Google, token phiên
│   ├─ Db.gs                lớp đọc/ghi Google Sheets + định nghĩa các cột
│   ├─ Api.gs               nhiệm vụ: tạo, sửa, tiếp nhận, nộp, duyệt, gia hạn, thêm người, chat
│   ├─ Docs.gs              văn bản, xác nhận phân loại, thẻ, hồ sơ cá nhân
│   ├─ Ai.gs                ★ trợ lý AI Gemini: đọc văn bản, gợi ý phân loại và nhiệm vụ
│   ├─ HoSo.gs              ★ Sổ công văn đến: hồ sơ công văn → tệp thành phần, người phụ trách, cài đặt
│   └─ Setup.gs             setup(), upgrade(), aiSelfTest(), installAiTrigger(), checkUsers(), sao lưu
├─ frontend/                ← đưa lên Cloudflare Pages
│   ├─ index.html           khung trang + màn hình đăng nhập
│   ├─ config.js            ★ file DUY NHẤT cần sửa: địa chỉ API + Client ID
│   ├─ api.js               hàm gọi backend
│   ├─ app.js               toàn bộ giao diện và xử lý sự kiện
│   ├─ hoso.js              ★ giao diện Sổ công văn đến, Tiếp nhận hồ sơ, Hồ sơ tôi phụ trách, Cài đặt (nạp sau app.js)
│   ├─ style.css            giao diện
│   └─ _headers             tiêu đề bảo mật cho Cloudflare
├─ kiem-thu/                bộ kiểm thử backend chạy bằng Node.js
└─ HUONG_DAN_TRIEN_KHAI.md  file này
```

**Các file liên kết với nhau thế nào**
- `index.html` nạp theo thứ tự `config.js` → `api.js` → `app.js` (có `?v=3` để ép trình duyệt tải bản mới).
- `config.js` đặt biến `CONFIG`; `api.js` đọc `CONFIG.API_URL`; `app.js` dùng `API.call(...)` và `CONFIG`.
- Mỗi tên hành động trong `app.js` (ví dụ `'submitTask'`) khớp một hàm trong `routes_()` ở `Api.gs` (ví dụ `apiSubmit_`).
- `Db.gs` có danh sách cột `SCHEMA`; `Setup.gs → setup()` dùng nó để tạo các sheet đúng cột.
- Hằng số dung lượng tệp có ở **hai nơi** và phải khớp: `CFG.MAX_FILE_MB` (Code.gs) và `MAX_FILE_MB` (config.js).

## 1. Chuẩn bị

| Cần có | Ghi chú |
|---|---|
| Tài khoản Google làm **chủ sở hữu** hệ thống | Khuyến nghị tạo một Gmail riêng của trường thay vì Gmail cá nhân của Hiệu trưởng. Bật xác minh hai bước. |
| Tài khoản GitHub | Để lưu mã và tự động xuất bản |
| Tài khoản Cloudflare | Miễn phí |
| Danh sách nhân viên + Gmail | Dạng Excel: họ tên, Gmail, năm sinh, chức vụ, tổ, cơ sở |

Toàn bộ phần dưới đây làm khi đăng nhập bằng tài khoản chủ sở hữu.

## 2. Bước 1 – Tạo "Client ID" để đăng nhập bằng Google

1. Vào <https://console.cloud.google.com>, tạo **dự án mới** (tên tùy ý, ví dụ `thcs-ngo-may`).
2. Mở mục **Google Auth Platform** (hoặc **APIs & Services → OAuth consent screen**) và cấu hình:
   - Loại người dùng: **External**.
   - Tên ứng dụng: `THCS Ngô Mây – Quản lý nhiệm vụ`; email hỗ trợ: email của bạn.
   - Phạm vi (scopes): chỉ để mặc định (email, profile, openid).
3. Chuyển trạng thái ứng dụng sang **In production** (Publish app). Nếu để *Testing*, chỉ những Gmail được thêm vào "Test users" mới đăng nhập được. Với các phạm vi cơ bản này Google thường không yêu cầu xác minh, nhưng hãy đọc thông báo hiển thị trên màn hình.
4. Mở **Clients → Create client** (hoặc **Credentials → Create credentials → OAuth client ID**):
   - Loại: **Web application**.
   - **Authorized JavaScript origins**: thêm `http://localhost:8000` (để thử trên máy). Địa chỉ Cloudflare sẽ thêm ở bước 6.
   - Không cần điền "Redirect URIs".
5. Sao chép **Client ID** (dạng `1234-abcd.apps.googleusercontent.com`). Client ID không phải bí mật. 761801522322-mbeq2l5cp6j55er0ej15c7u79qe983d5.apps.googleusercontent.com

## 3. Bước 2 – Tạo backend trên Google Apps Script

1. Vào <https://script.google.com> → **New project**, đặt tên `thcs-ngo-may-api`.
2. **Project Settings** (biểu tượng bánh răng) → bật **Show "appsscript.json" manifest file in editor**.
3. Quay lại **Editor**:
   - Mở `appsscript.json`, xóa nội dung, dán nội dung file `backend/appsscript.json`.
   - Mở file `Code.gs` mặc định, xóa nội dung, dán nội dung `backend/Code.gs`.
   - Bấm **+ → Script** để tạo thêm 5 file tên `Auth`, `Db`, `Api`, `Docs`, `Setup` và dán nội dung tương ứng (Apps Script tự thêm đuôi `.gs`).
4. **Project Settings → Script properties → Add script property**, thêm 3 dòng:

   | Property | Giá trị |
   |---|---|
   | `GOOGLE_CLIENT_ID` | Client ID ở bước 1 |
   | `ADMIN_EMAIL` | Gmail của Hiệu trưởng (đúng email dùng đăng nhập Google) |
   | `ADMIN_NAME` | Họ tên Hiệu trưởng, ví dụ `Nguyễn Thị Lan Anh` |

5. Ở trình soạn thảo, chọn hàm **`setup`** trong danh sách hàm → **Run**. Lần đầu Google hỏi cấp quyền: **Review permissions** → chọn tài khoản → **Advanced → Go to ... (unsafe)** → **Allow**. (Cảnh báo này là bình thường vì đây là script do chính bạn viết.)
6. Xem **Execution log**. Nếu thành công bạn sẽ thấy đường dẫn tới Google Sheet và thư mục Drive vừa được tạo:
   - Google Sheet `QuanLyNhiemVu – THCS Ngô Mây` với 12 sheet đúng cột, có sẵn tài khoản Hiệu trưởng (`U001`, quyền `admin`) và 5 thẻ phân loại văn bản.
   - Thư mục Drive `QuanLyNhiemVu – THCS Ngô Mây` gồm `VanBan`, `TaiLieuGiao`, `NopBai`.
7. (Khuyến nghị) Chạy hàm **`installWeeklyBackup`** để bật sao lưu Sheet mỗi Chủ nhật 2 giờ sáng (giữ 8 bản gần nhất, nằm trong thư mục `Backups` của Drive).

> **Không chia sẻ** Google Sheet và thư mục Drive cho bất kỳ ai. Nhân viên chỉ truy cập qua website; mọi thứ đi qua script nên quyền được kiểm soát ở backend.

### Nhập danh sách nhân viên (sheet `Users`)

Mở Google Sheet vừa tạo → sheet **Users**. Mỗi nhân viên một dòng (dòng 2 là Hiệu trưởng):

| Cột | Ý nghĩa | Quy tắc |
|---|---|---|
| `user_id` | Mã duy nhất | `U002`, `U003`, … không trùng |
| `full_name` | Họ tên hiển thị | **Không được trùng nhau** (hệ thống nhận diện người trong nhiệm vụ theo tên) |
| `email` | Gmail đăng nhập | Viết thường, đúng địa chỉ Google nhận diện; mỗi email một dòng |
| `birth_year`, `address`, `gender`, `phone` | Hồ sơ (năm sinh, địa chỉ, giới tính `Nam`/`Nữ`, số điện thoại) | Có thể để trống. Nên định dạng cột `phone` là *Văn bản thuần* để Sheets không xóa số 0 đầu |
| `position` | Chức vụ (chỉ để hiển thị, **không** ảnh hưởng quyền) | ví dụ `Phó hiệu trưởng`, `Tổ trưởng chuyên môn`, `Tổ phó chuyên môn`, `Giáo viên`, `Nhân viên` |
| `app_role` | Quyền trong hệ thống — **quyền chỉ xét theo cột này** | `admin` (Hiệu trưởng: toàn quyền), `leader` (tạo và giám sát nhiệm vụ do mình tạo, duyệt cấp 1, tải và phân loại văn bản, nhận đề xuất AI; xem mục 15), `staff` (thực hiện nhiệm vụ). Một vai trò có thể gồm nhiều chức vụ, ví dụ leader có thể là Phó hiệu trưởng, Tổ trưởng hay Tổ phó chuyên môn. |
| `department` | Tổ chuyên môn | Đúng một trong 8 tổ (xem `LISTS.dept` trong Code.gs) |
| `campus` | Cơ sở | `Trường chính` hoặc `Phân hiệu` |
| `active` | Được phép truy cập | `TRUE` hoặc `FALSE` (tạm dừng) |
| `is_deleted` | Đã xóa (nghỉ việc) | Để trống hoặc `FALSE`. Hệ thống tự ghi `TRUE` khi Hiệu trưởng xóa nhân sự ở mục Nhân sự |
| `created_at` | Ngày tạo | Dạng `2026-09-01T08:00:00` |

Sau khi nhập, quay lại Apps Script chạy hàm **`checkUsers`**. Nó báo email trùng, họ tên trùng, giá trị sai danh mục, hoặc `app_role` không phải `admin`/`leader`/`staff`.

**Quan trọng khi sửa sheet bằng tay:** không xóa hoặc đổi tên dòng tiêu đề (dòng 1), không chèn dòng trống giữa dữ liệu, không để trống cột đầu của một dòng có dữ liệu. Các sheet khác (Tasks, Documents…) do hệ thống tự ghi, hạn chế sửa tay.

## 4. Bước 3 – Triển khai backend thành web app

1. **Deploy → New deployment** → biểu tượng bánh răng → chọn **Web app**.
2. Cấu hình:
   - **Execute as: Me** (tài khoản chủ sở hữu).
   - **Who has access: Anyone**.
3. **Deploy** → sao chép **Web app URL** (kết thúc bằng `/exec`).
4. Kiểm tra: dán URL vào trình duyệt. Thấy chuỗi `{"ok":true,"data":"THCS Ngô Mây API đang chạy"}` là backend đã chạy.

Vì sao chọn "Anyone"? Website ở tên miền khác nên không mang theo đăng nhập Google; việc xác thực do mã trong `Auth.gs` đảm nhiệm (kiểm tra token Google và danh sách `Users`). Không chọn "Execute as the user accessing", vì khi đó Sheet và Drive phải chia sẻ cho cả trường.

**Khi sửa mã backend sau này:** lưu file → **Deploy → Manage deployments** → bút chì → **Version: New version** → **Deploy**. Địa chỉ `/exec` giữ nguyên. Nếu chỉ lưu mà không tạo version mới, website vẫn chạy mã cũ.

## 5. Bước 4 – Cấu hình và thử website trên máy

1. Mở `frontend/config.js`, thay hai giá trị:
   ```js
   API_URL: 'https://script.google.com/macros/s/xxxxxxxx/exec',
   GOOGLE_CLIENT_ID: '1234-abcd.apps.googleusercontent.com',
   ```
2. Trong thư mục `frontend`, chạy một máy chủ tĩnh (cần Python 3):
   ```
   python3 -m http.server 8000
   ```
3. Mở <http://localhost:8000>, bấm **Đăng nhập với Google** bằng Gmail Hiệu trưởng. Vào được màn hình "Tổng quan điều hành" là kết nối thành công.

Nếu nút Google không hiện hoặc báo lỗi `origin_mismatch`, xem mục 11.

## 6. Bước 5 – Xuất bản trên Cloudflare Pages

**Cách A – qua GitHub (khuyên dùng, tự cập nhật khi đẩy mã):**
1. Tạo kho GitHub (có thể để **Private**), đưa toàn bộ thư mục `thcs-ngo-may` lên.
   Trước khi đưa lên, đảm bảo `config.js` đã có API URL và Client ID đúng (cả hai đều không phải bí mật).
2. <https://dash.cloudflare.com> → **Workers & Pages → Create → Pages → Connect to Git**, chọn kho.
3. Cấu hình build (tên ô có thể khác chút tùy giao diện hiện tại):
   - Framework preset: **None**
   - Build command: *để trống*
   - Build output directory: **`frontend`**
4. **Save and Deploy**. Sau vài chục giây bạn có địa chỉ dạng `https://ten-du-an.pages.dev`.

**Cách B – không dùng GitHub:** Pages → **Create → Pages → Upload assets**, kéo thả thư mục `frontend`.

(Tùy chọn) Gắn tên miền riêng của trường ở tab **Custom domains** của dự án Pages.

## 7. Bước 6 – Cho phép địa chỉ Cloudflare đăng nhập

Quay lại Google Cloud Console → **Clients** → client đã tạo → thêm vào **Authorized JavaScript origins**:
- `https://ten-du-an.pages.dev` (và tên miền riêng nếu có).

Lưu, chờ 1–5 phút để áp dụng, rồi mở địa chỉ Cloudflare và đăng nhập thử.

## 8. Quy trình vận hành hằng ngày

| Việc | Cách làm |
|---|---|
| Thêm nhân viên mới | Hiệu trưởng vào mục **Nhân sự → + Thêm nhân sự** trên website. Có hiệu lực ngay. (Vẫn có thể thêm dòng trực tiếp vào sheet `Users` rồi chạy `checkUsers`.) |
| Nhân viên thôi việc | Mục **Nhân sự** → bấm tên → **Tạm dừng truy cập** (nghỉ tạm) hoặc **Xóa nhân sự** (nghỉ hẳn). Có hiệu lực ngay. Cách cũ: đổi `active` thành `FALSE` trong sheet `Users`. Mất quyền trong tối đa **90 giây** (độ trễ của bộ nhớ đệm, xem mục 13), không cần chờ hết phiên. Muốn có hiệu lực ngay, chạy hàm `clearCache` trong Apps Script. |
| Đổi chức vụ, tổ, cơ sở, phân quyền | Mục **Nhân sự** → bấm tên → **Sửa thông tin** hoặc **Lưu phân quyền**. Đổi chức vụ **không** làm thay đổi quyền; quyền chỉ theo `app_role` (admin/leader/staff). Đổi trên website có hiệu lực ngay; sửa tay trong sheet có hiệu lực sau tối đa 90 giây. |
| Nhân viên không đăng nhập được | Xem thông báo lỗi trên màn hình đăng nhập (có ghi email Google nhận diện) và đối chiếu với cột `email` trong sheet `Users`. |
| Xem dung lượng Drive | Vào <https://drive.google.com/settings/storage>. Tài khoản cá nhân có 15 GB dùng chung với Gmail. Nên kiểm tra mỗi học kỳ; khi gần đầy, lưu trữ thư mục `NopBai` của năm cũ về máy rồi xóa. |
| Sao lưu | Tự động mỗi tuần nếu đã chạy `installWeeklyBackup`. Có thể chạy `backup` bất kỳ lúc nào. Google Sheets cũng có lịch sử phiên bản (File → Version history). |
| Chuyển giao cho Hiệu trưởng mới | Tốt nhất dùng Gmail riêng của trường làm chủ sở hữu rồi chuyển mật khẩu. Nếu chủ sở hữu thay đổi, phải sao chép project sang tài khoản mới và chạy lại từ bước 2 (có thể trỏ `SHEET_ID`, `FOLDER_*` tới dữ liệu cũ sau khi chuyển quyền sở hữu). |
| Sửa giao diện | Sửa file trong `frontend`, đẩy lên GitHub, Cloudflare tự cập nhật. Tăng `?v=1` thành `?v=2` trong `index.html` để người dùng nhận bản mới. |

## 9. Danh sách kiểm tra khi chạy thật (những điều chưa thể thử trước)

Mã đã được kiểm thử ở hai mức: toàn bộ logic backend trên môi trường Google **giả lập** (92 tình huống, xem `kiem-thu/`), và giao diện trên Chromium thật nối với backend giả lập. **Chưa** thử trên Google thật, nên hãy kiểm tra theo thứ tự sau ngay sau khi triển khai:

1. Đăng nhập bằng Gmail Hiệu trưởng → vào được trang admin.
2. Đăng nhập bằng một Gmail **không** có trong sheet `Users` → thấy thông báo "chưa được cấp quyền".
3. Tạo nhiệm vụ có đính một tệp, giao cho một tài khoản staff; đăng nhập staff (trình duyệt khác hoặc cửa sổ ẩn danh) → thấy nhiệm vụ, tải được tài liệu.
4. Staff nộp kết quả kèm tệp **gần mức giới hạn** (ví dụ 9 MB). Nếu lỗi hoặc rất chậm, hạ `MAX_FILE_MB` ở **cả** `Code.gs` và `config.js` (ví dụ còn 5), rồi tạo version mới.
5. Mở nhiệm vụ trên hai thiết bị, gửi tin nhắn từ một bên, bên kia thấy sau tối đa vài chục giây.
6. Admin bấm **Tải PDF thống kê**, mở được file.
7. Mở bảng điều khiển trình duyệt (F12 → Console) khi tải trang trên Cloudflare, không có lỗi liên quan `Content-Security-Policy`.
8. Thử trên điện thoại thật.
9. Để phiên quá 8 giờ (hoặc xóa token trong `sessionStorage`), thao tác tiếp theo phải đưa người dùng về màn hình đăng nhập.

## 10. Bảo mật – các điểm đã làm và việc bạn cần giữ

Đã làm trong mã:
- Mọi thao tác kiểm tra quyền ở backend; nhân viên chỉ thấy nhiệm vụ được giao; chỉ admin duyệt, xóa, phân loại.
- Chỉ email trong sheet `Users` đang `active` mới đăng nhập được; khóa tài khoản có hiệu lực trong tối đa 90 giây (hoặc ngay nếu chạy `clearCache`).
- Token phiên ký HMAC, hết hạn sau 8 giờ, lưu trong `sessionStorage` (đóng tab là mất).
- Chặn "công thức độc hại" khi người dùng nhập văn bản bắt đầu bằng `=`, `+`, `-`, `@`.
- Giới hạn định dạng, dung lượng và số lượng tệp; chặn văn bản trùng tên + dung lượng.
- Nhân viên không tự nâng quyền được (không tự sửa chức vụ, tổ, cơ sở, `app_role`).
- Tiêu đề bảo mật và CSP trong `_headers`.

Việc bạn cần giữ:
- Bật **xác minh hai bước** cho tài khoản chủ sở hữu, đây là điểm yếu duy nhất của toàn hệ thống.
- Không chia sẻ Sheet, thư mục Drive, và quyền chỉnh sửa Apps Script cho người khác.
- Không công khai `TOKEN_SECRET`. Nếu nghi ngờ lộ: xóa property `TOKEN_SECRET`, chạy lại `setup()`; mọi người sẽ phải đăng nhập lại.

## 11. Xử lý sự cố

| Triệu chứng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| Không thấy nút "Đăng nhập với Google" | CSP chặn, hoặc mất mạng, hoặc chưa tải script Google | Mở Console, tìm lỗi. Kiểm tra `_headers` còn nguyên và đã triển khai |
| `Error 400: origin_mismatch` | Địa chỉ website chưa nằm trong Authorized JavaScript origins | Bước 7; chú ý đúng `https://`, không có dấu `/` ở cuối |
| `Access blocked: app not verified` / chỉ vài người đăng nhập được | Ứng dụng OAuth đang ở chế độ Testing | Bước 1.3: chuyển sang In production |
| "Máy chủ trả về dữ liệu không hợp lệ" | `API_URL` sai, hoặc web app chưa triển khai "Anyone" | Mở `API_URL` trên trình duyệt phải thấy `{"ok":true...}`; kiểm tra bước 4.2 |
| Lỗi `CORS` / `Failed to fetch` | Triển khai sai kiểu truy cập, hoặc dùng địa chỉ `/dev` | Dùng đúng địa chỉ `/exec` của bản triển khai; kiểm tra "Who has access: Anyone" |
| Sửa mã rồi nhưng website vẫn như cũ | Chưa tạo New version | Mục 4, "Khi sửa mã backend" |
| "Email … chưa được cấp quyền" | Email không khớp sheet `Users` | So sánh chính xác từng ký tự (chú ý dấu chấm trong Gmail), `active = TRUE` |
| "Hệ thống đang bận" | Nhiều người ghi cùng lúc | Thử lại sau vài giây |
| Vừa sửa sheet bằng tay nhưng website chưa thấy | Bộ nhớ đệm giữ dữ liệu tối đa 90 giây | Chờ 90 giây hoặc chạy hàm `clearCache` trong Apps Script |
| `Exceeded maximum execution time` hoặc tải rất chậm | Tệp quá lớn hoặc sheet quá nhiều dòng | Hạ `MAX_FILE_MB`; lưu trữ dữ liệu cũ |
| "Thiếu sheet: …" | Chưa chạy `setup()`, hoặc đổi tên sheet | Chạy `setup()` (an toàn khi chạy lại, không ghi đè dữ liệu) |
| `Service invoked too many times` | Vượt hạn mức hằng ngày của Apps Script | Chờ sang ngày; tăng `POLL_DETAIL_MS` và `POLL_LIST_MS` trong `config.js` để giảm số lần gọi |

## 12. Giới hạn đã biết

- **Tốc độ:** mỗi thao tác phải qua Apps Script, thường chậm hơn một cơ sở dữ liệu chuyên dụng. Chat không phải thời gian thực mà được làm mới định kỳ: 12 giây khi đang mở một nhiệm vụ (`POLL_DETAIL_MS`) và 45 giây ở các trang danh sách (`POLL_LIST_MS`). Tab bị ẩn thì không làm mới.
- **Hạn mức Apps Script** (thời gian chạy mỗi lần, số lần chạy đồng thời, số lần gọi mỗi ngày) tính chung cho tài khoản chủ sở hữu. Với vài chục đến vài trăm nhân viên thường đủ, nhưng nên theo dõi trong vài tuần đầu.
- **Kích thước tệp:** tệp được gửi dưới dạng base64 trong một yêu cầu, nên giới hạn thực tế nhỏ hơn nhiều so với giới hạn lý thuyết của Apps Script. Mặc định 10 MB mỗi tệp; hãy kiểm tra ở mục 9.4.
- **Họ tên phải duy nhất:** hệ thống hiển thị và đối chiếu người theo họ tên. Nếu hai người trùng tên, hãy thêm ký hiệu phân biệt (ví dụ "Nguyễn Văn An (Toán)").
- **Xác minh token Google** dùng điểm cuối `tokeninfo` của Google. Phù hợp với quy mô nhỏ vì chỉ gọi lúc đăng nhập (một lần mỗi 8 giờ).
- **Điểm lỗi duy nhất:** nếu tài khoản chủ sở hữu bị khóa, cả hệ thống ngừng hoạt động. Hãy giữ cách khôi phục tài khoản cập nhật và sao lưu định kỳ.
- **Đăng nhập chỉ bằng Google.** Phương án mật khẩu 6 số không được cài đặt vì mô hình thuần Google không có nơi lưu mật khẩu an toàn.

Khi trường phát triển (nhiều người dùng, nhiều tệp, cần chat tức thời), có thể thay `Db.gs` và `saveDrive_` bằng Supabase và Cloudflare R2 mà giao diện và các hàm nghiệp vụ gần như không đổi.

## 13. Tốc độ và bộ nhớ đệm

**Vì sao chậm:** mỗi lần gọi, Apps Script phải khởi chạy rồi đọc lại hàng chục sheet từ Google Sheets. Đo thực tế (F12 → Network → lọc `exec`) trước khi tối ưu cho thấy mỗi lần gọi mất khoảng 4,5–5,6 giây. Dòng trạng thái `302` là bước chuyển hướng bình thường của Apps Script, thời gian hiển thị chính là lúc script đang chạy.

**Đã tối ưu trong mã:**
- **Bộ nhớ đệm** (`Db.gs`): dữ liệu các sheet được giữ tối đa 90 giây và dùng chung cho mọi người dùng. Bảng nào vừa được ghi sẽ tự bị xóa khỏi đệm, nên dữ liệu qua ứng dụng luôn mới. Khi chạy kiểm thử, lần đọc thứ hai từ đệm không phải đọc sheet nào.
- **Một lần gọi thay vì hai**: sau mỗi thao tác ghi, và sau khi đăng nhập, backend trả kèm luôn dữ liệu mới nhất.
- **Làm mới thưa hơn**: khi chuyển trang chỉ tải lại nếu dữ liệu cũ hơn `NAV_REFRESH_MS` (mặc định 15 giây); trang danh sách làm mới mỗi 45 giây.
- **Báo đang xử lý**: thanh tiến trình trên cùng và dòng "Đang tải dữ liệu…" khi mở trang.
- **Đánh thức backend** bằng một yêu cầu nhẹ khi mở màn hình đăng nhập.

**Đánh đổi bạn cần biết:** nếu bạn sửa Google Sheet **bằng tay** (thêm nhân viên, khóa tài khoản...), website thấy thay đổi sau tối đa 90 giây. Muốn thấy ngay, chạy hàm `clearCache` trong Apps Script. Sửa qua website thì luôn cập nhật ngay.

**Cách cập nhật khi đã triển khai:**
1. Apps Script: dán lại các file `Db.gs`, `Code.gs`, `Setup.gs`, rồi **Deploy → Manage deployments → bút chì → New version → Deploy**.
2. Giao diện: đẩy thư mục `frontend` lên GitHub (Cloudflare tự cập nhật). Không cần đổi `config.js` nếu bạn đã điền đúng; chỉ thêm dòng `NAV_REFRESH_MS: 15000` nếu file của bạn chưa có.
3. Mở website bằng Ctrl+F5 để tải bản mới (chúng tôi đã đổi `?v=1` thành `?v=2`).

**Đo lại để so sánh:** F12 → Network → lọc `exec` → xem cột **Time**. Lần gọi đầu sau thời gian không dùng vẫn có thể chậm (backend khởi động lại); hãy so các lần gọi từ thứ hai trở đi.

**Chỉnh số liệu trong `config.js`:** `POLL_DETAIL_MS` (chu kỳ làm mới khi đang mở nhiệm vụ), `POLL_LIST_MS` (chu kỳ làm mới trang danh sách), `NAV_REFRESH_MS` (độ cũ tối đa khi chuyển trang). Tăng các số này để giảm số lần gọi backend, đổi lại dữ liệu của người khác hiện chậm hơn.

**Nếu vẫn chậm:** Apps Script có độ trễ vốn có mỗi lần gọi nên không thể nhanh bằng website dùng cơ sở dữ liệu chuyên dụng. Khi đó cân nhắc thay Google Sheets bằng Supabase hoặc Cloudflare D1 (giữ nguyên giao diện, thay `Db.gs` và `saveDrive_`).

## 14. Trợ lý AI (Gemini): đọc văn bản, gợi ý phân loại và nhiệm vụ

### 14.1 AI làm gì
1. Hiệu trưởng (hoặc nhân viên) **tải văn bản** lên website. Tệp nằm ở thư mục tạm `VanBan/_Cho_xac_nhan` trong Drive.
2. **Gemini đọc** văn bản và gợi ý: loại văn bản, cơ quan ban hành, số ký hiệu, trích yếu và các việc nhà trường phải làm (tên, nội dung, hạn).
3. Ở mục **Tải văn bản**, mỗi văn bản chờ phân loại có sẵn hai ô **Loại văn bản** và **Cơ quan ban hành** (AI điền sẵn nếu bật; AI tắt thì để trống để chọn tay), kèm độ tin cậy và dòng "Sẽ lưu vào: Drive › ...". Hiệu trưởng giữ hoặc đổi lựa chọn rồi bấm **Lưu và đồng ý**. **Bắt buộc chọn đủ cả hai** thì tệp mới được chuyển vào thư mục `VanBan/<cơ quan>/<loại>` và hiện trong **Kho văn bản**. Cuối trang có hai khu vực **Thẻ phân loại theo loại văn bản** và **Thẻ phân loại theo cơ quan ban hành** để thêm, đổi tên, xóa (cơ quan mới tự có thư mục `10_...`, `11_...` trên Drive; chỉ xóa được cơ quan chưa có văn bản).
4. Các việc AI tìm thấy xuất hiện ở mục **Đề xuất nhiệm vụ từ AI**. Hiệu trưởng xem lại, chọn người được giao và bổ sung rồi mới giao. AI chỉ điền tên, nội dung, thời hạn.

AI chỉ **gợi ý**. Không có thao tác thật nào (đưa tệp vào thư mục, tạo nhiệm vụ) xảy ra khi chưa có người bấm xác nhận.

**Cách tính hạn:** nếu văn bản nêu ngày cụ thể, hạn nội bộ sớm hơn 2 ngày (lùi về ngày làm việc). Nếu nêu hạn kiểu "trong 05 ngày làm việc kể từ ngày nhận", **chương trình** tự cộng ngày (bỏ thứ Bảy, Chủ nhật; chưa trừ ngày lễ), không để AI tự tính. Không có hạn hoặc hạn đã qua thì để trống. Mỗi đề xuất có dòng giải thích cách tính. Muốn đổi số ngày sớm hơn, sửa `BUFFER_DAYS` trong `Ai.gs`.

### 14.2 Chi phí và quyền riêng tư
- Dùng **Gemini API bản trả phí (bật thanh toán)**. Ở bản trả phí, Google nêu rõ dữ liệu gửi qua API không dùng để huấn luyện mô hình. Bản miễn phí thì có thể bị dùng, **không dùng bản miễn phí cho văn bản của trường**.
- Chi phí mô hình "flash" rất thấp: một văn bản vài trang thường chỉ vài trăm đồng. Hãy đặt **ngân sách hằng tháng** trong Google Cloud (mục 14.3, bước 5).
- Văn bản có dấu **Mật / Tối mật / Tuyệt mật**: không nên tải lên hệ thống này. Nếu lỡ tải, AI không gợi ý nhiệm vụ cho văn bản đó, nhưng nội dung vẫn đã gửi tới Google.
- Chỉ Hiệu trưởng thấy kết quả AI. Nhân viên chỉ thấy văn bản của mình đang "chờ phân loại".

### 14.3 Triển khai từng bước

**Bước 1. Cập nhật mã nguồn trong máy** (phần này đã được cập nhật sẵn trong thư mục dự án). Kiểm tra bằng:

    cd kiem-thu
    node run.js        (kết quả cuối: 0 lỗi)

**Bước 2. Đẩy giao diện lên GitHub** (Cloudflare tự cập nhật sau 1 đến 2 phút):

    git add -A
    git commit -m "Them tro ly AI Gemini"
    git push origin master

**Bước 3. Cập nhật backend trong Apps Script** (làm TRƯỚC khi mở website bản mới, hoặc ngay sau; ít nhất phải làm xong trước khi dùng):
1. Mở dự án Apps Script. Dán lại **toàn bộ** các file: `Code.gs`, `Db.gs`, `Api.gs`, `Docs.gs`, `Setup.gs`. **Tạo file mới `Ai.gs`** (dấu + cạnh "Files" → Script) và dán nội dung `backend/Ai.gs`. `Auth.gs` và `appsscript.json` không đổi.
2. Nhấn **Lưu**. Chọn hàm **`upgrade`** → **Chạy**. Hàm này thêm các cột/sheet còn thiếu (`Agencies` chứa danh sách cơ quan, `AiSuggestions`, `AiFeedback`, các cột `ai_*` của `Documents`, cột `src_doc` của `Tasks`), thêm 11 thẻ loại văn bản mặc định còn thiếu và tạo thư mục `_Cho_xac_nhan`. Chạy lại nhiều lần vẫn an toàn.
3. Lần chạy đầu Google hỏi cấp quyền thêm (kết nối dịch vụ bên ngoài để gọi Gemini): chọn **Review permissions → Allow**. Nếu thấy "chưa xác minh", chọn Advanced → Go to ... (unsafe) → Allow (vì đây là dự án của chính bạn).

**Bước 4. Tạo khóa Gemini API**
1. Vào https://aistudio.google.com bằng tài khoản Google của trường, chọn **Get API key → Create API key**. Nên tạo trong một dự án Google Cloud riêng cho nhà trường.
2. Bật **thanh toán** cho dự án đó (Billing, gắn thẻ thanh toán). Đây là điều kiện để dùng bản trả phí.
3. Sao chép khóa (bắt đầu bằng `AIza...`). **Không gửi khóa qua tin nhắn, email hay dán vào mã nguồn.**

**Bước 5. Đặt ngân sách**: Google Cloud Console → Billing → Budgets & alerts → tạo ngân sách (ví dụ 100.000 đ/tháng) kèm cảnh báo email ở 50% và 90%. Đồng thời có thể đặt hạn mức yêu cầu (quota) thấp cho Gemini API.

**Bước 6. Nhập cấu hình vào Apps Script**: Project Settings (bánh răng) → **Script properties** → Add:

| Tên | Giá trị | Ghi chú |
|---|---|---|
| `GEMINI_API_KEY` | khóa `AIza...` | **Bắt buộc** để bật AI |
| `GEMINI_MODEL` | tùy chọn | Mặc định `gemini-3.6-flash`. Muốn rẻ hơn: `gemini-3.5-flash-lite`. Tên mô hình do Google đổi theo thời gian, xem danh sách tại ai.google.dev, thấy báo lỗi 404 thì đổi tên này, không cần sửa mã |
| `AI_ENABLED` | `false` | Chỉ dùng khi muốn **tắt tạm** AI (xóa dòng này để bật lại) |
| `AI_GUIDE` | tùy chọn | Vài đoạn nói về cách Hiệu trưởng phân loại và giao việc (xem 14.5) |
| `FOLDER_VANBAN` | tùy chọn | Mã thư mục Drive để lưu văn bản. Chỉ đổi khi muốn dùng kho văn bản **có sẵn** của Hiệu trưởng (xem 14.4) |

**Bước 7. Chạy thử AI**: chọn hàm **`aiSelfTest`** → Chạy → xem **Nhật ký thực thi**. Kết quả đúng: loại `Công văn`, cơ quan `03`, có 2 nhiệm vụ và hạn gần 30/11/2026 (sớm hơn 2 ngày, lùi về ngày làm việc). Nếu lỗi, xem 14.6.

**Bước 8. Bật bộ hẹn giờ dự phòng**: chạy hàm **`installAiTrigger`**. Cứ 5 phút hệ thống tự xử lý các văn bản AI chưa đọc xong (ví dụ người dùng đóng trang sớm hoặc Gemini báo bận).

**Bước 9. Triển khai phiên bản mới**: **Deploy → Manage deployments → biểu tượng bút chì → Version: New version → Deploy**. Địa chỉ `/exec` giữ nguyên nên không cần sửa `config.js`.

**Bước 10. Dọn nhiệm vụ đã xóa từ trước (không bắt buộc)**: chạy hàm **`purgeDeletedTasks`**. Hàm xóa chat, lịch sử... của các nhiệm vụ đã "xóa" trước đây, chỉ trong Google Sheets, không đụng tới Drive.

**Bước 11. Thử trên website** (mở bằng Ctrl+F5, đăng nhập bằng tài khoản Hiệu trưởng):
1. **Tải văn bản** → chọn một công văn thật (không mật) → Tải lên → sau 10 đến 30 giây dòng văn bản hiện gợi ý AI.
2. Bấm **Lưu và đồng ý** (đổi ô loại/cơ quan trước nếu AI chọn chưa đúng) → vào Drive kiểm tra tệp đã nằm đúng thư mục `<cơ quan>/<loại>` → mục **Kho văn bản** có văn bản.
3. **Đề xuất nhiệm vụ từ AI** → Xem và giao việc → chọn người → Giao. Mở nhiệm vụ: có dòng **Văn bản nguồn** và nút **Tìm trong kho**.
4. Đăng nhập bằng tài khoản nhân viên: **Kho văn bản** có bộ lọc mã, tên, loại, cơ quan; thử tải một văn bản lên và xem dòng "chờ phân loại".
5. Xóa một nhiệm vụ thử: kiểm tra các sheet `Messages`, `History`, `Submissions`... không còn dòng của nhiệm vụ đó, còn tệp trong Drive vẫn nguyên.

### 14.4 Kho văn bản có sẵn trên Drive của Hiệu trưởng
Hiệu trưởng đang có các thư mục `01_BO_GIAO_DUC_VA_DAO_TAO` ... `09_CHO_PHAN_LOAI`. Hệ thống nhận ra thư mục cơ quan theo **hai chữ số đầu** (01 đến 09) nên dùng được thư mục có sẵn; bên trong tự tạo/dùng thư mục loại (`Cong_van`, `Quyet_dinh`...). Để dùng kho có sẵn:
1. Mở thư mục chứa 9 thư mục đó trong Drive, sao chép mã ở cuối địa chỉ (`.../folders/<MÃ>`).
2. Đặt Script property `FOLDER_VANBAN` = mã đó. Tài khoản chạy Apps Script phải có quyền **chỉnh sửa** thư mục.
3. Văn bản cũ đã nằm sẵn trong kho vẫn ở nguyên chỗ; hệ thống chỉ quản lý văn bản tải qua website.
Nếu thư mục cơ quan chưa có, hệ thống tự tạo theo tên chuẩn (xem `AGENCIES` trong `Code.gs`).

### 14.5 Giúp AI phân loại đúng hơn
- **Tự học từ sửa của Hiệu trưởng:** mỗi lần bạn sửa gợi ý của AI, hệ thống ghi vào sheet `AiFeedback`; 8 lần sửa gần nhất được đưa vào lời nhắc ở các văn bản sau.
- **`AI_GUIDE`:** có thể nhờ ChatGPT tóm tắt cách phân loại/giao việc của Hiệu trưởng thành vài đoạn ngắn (ví dụ "Công văn của Sở về thi đua luôn giao Tổ trưởng; văn bản về tài chính chỉ để biết") rồi dán vào đây (tối đa khoảng 6.000 ký tự).
- Danh sách thẻ do Hiệu trưởng quản lý ở trang **Tải văn bản** (cuối trang). AI chỉ chọn trong các thẻ đang có. Thẻ cũ không dùng (Nghị định, Tài liệu giảng dạy, Hình ảnh / video) có thể xóa nếu không cần.
- Tệp hỗ trợ đọc: PDF, ảnh (PNG/JPG), DOCX, XLSX, PPTX, TXT, CSV. Tệp khác (ví dụ MP4) cần phân loại thủ công. PDF scan (ảnh chụp) vẫn đọc được vì Gemini đọc trực tiếp tệp.

### 14.6 Xử lý sự cố AI
| Hiện tượng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| Dòng văn bản ghi "AI đang tắt" | Chưa có `GEMINI_API_KEY` hoặc `AI_ENABLED=false` | Kiểm tra Script properties; chạy `aiSelfTest` |
| "Gemini báo lỗi 400" kèm "API key" | Khóa sai | Tạo lại khóa, dán lại |
| "Gemini báo lỗi 404" | Tên mô hình đã đổi | Đặt `GEMINI_MODEL` theo tên mới trong tài liệu Gemini |
| "Gemini đang giới hạn tần suất" (429) | Hết hạn mức / chưa bật thanh toán | Kiểm tra Billing và quota; hệ thống tự thử lại |
| "AI không đọc được" (failed) | Lỗi tạm thời 3 lần liên tiếp | Bấm **Chạy AI**, hoặc tự chọn loại và cơ quan rồi **Lưu và đồng ý** |
| "Hệ thống đang bận" | Nhiều người thao tác cùng lúc | Thử lại sau vài giây |
| Không có nhiệm vụ nào được gợi ý | Văn bản chỉ để biết, hoặc là văn bản Mật | Bình thường |
| Sai loại/cơ quan | AI không chắc (độ tin cậy thấp được ghi chú "nên kiểm tra kỹ") | Đổi ô loại/cơ quan rồi **Lưu và đồng ý**; hệ thống ghi nhớ để lần sau tốt hơn |

Xem lỗi chi tiết: Apps Script → **Executions** (Nhật ký thực thi).

### 14.7 Xóa nhiệm vụ: dữ liệu nào mất, dữ liệu nào giữ
- **Xóa trong Google Sheets:** người được giao, danh sách tệp, kết quả nộp, báo cáo tiến độ, gia hạn, tin nhắn, lịch sử, thông báo của nhiệm vụ.
- **Giữ nguyên trong Drive:** tài liệu giao và mọi tệp nhân viên đã nộp (thư mục `TaiLieuGiao/<mã>` và `NopBai/<mã>`). Muốn dọn Drive, hãy xóa thủ công khi cần.
- **Dòng trong sheet `Tasks`** chỉ còn mã nhiệm vụ (tên và nội dung bị xóa, đánh dấu đã xóa) để **mã không bao giờ cấp lại**; nếu cấp lại, tệp của nhiệm vụ mới sẽ lẫn vào thư mục Drive của nhiệm vụ cũ. Mỗi dòng như vậy rất nhỏ.
- Thao tác **không thể khôi phục** (ngoài bản sao lưu hằng tuần của Sheet).
- Nếu xóa **văn bản**, tệp được chuyển vào thùng rác Drive; các nhiệm vụ đã tạo từ văn bản đó vẫn còn và ghi "văn bản đã bị xóa khỏi kho".

### 14.8 Quay lại nếu có sự cố
- Tắt AI ngay: đặt `AI_ENABLED` = `false`. Website vẫn chạy, mọi văn bản phân loại thủ công.
- Quay về bản cũ: Apps Script → Deploy → Manage deployments → chọn phiên bản cũ. Các cột và sheet mới thêm vào không làm hỏng bản cũ.

### 14.9 Bản ai-6: tài liệu từ kho, xóa văn bản hoàn toàn, tải lên nhanh hơn

1. Dán lại các file `.gs` đã đổi (Api.gs, Code.gs, Db.gs, Docs.gs, Setup.gs), chạy hàm `upgrade` một lần (tạo sheet `TaskDocs`), rồi **Deploy → Manage deployments → bút chì → New version**. Mở địa chỉ `/exec` phải thấy `ai-6`.
2. Giao hoặc sửa nhiệm vụ: ngoài việc tải tệp lên, ô “Hoặc đính kèm văn bản có sẵn trong Kho văn bản” cho tìm theo mã, tên, số ký hiệu và chọn nhiều văn bản (tối đa 10, chỉ văn bản đã phân loại). Người được giao thấy và tải được các văn bản này ở chi tiết nhiệm vụ.
3. Xóa văn bản trong kho: xóa hẳn dòng trong Google Sheets (văn bản, đề xuất AI, liên kết với nhiệm vụ, thông báo, ghi nhận sửa phân loại) và chuyển tệp trong Drive vào thùng rác (khôi phục được 30 ngày). Nhiệm vụ đã giao từ văn bản đó vẫn còn, chỉ mất liên kết. Mã văn bản đã xóa không được cấp lại.
4. Các văn bản đã xóa từ bản cũ (chỉ bị đánh dấu): chạy hàm `purgeDeletedDocs` một lần để xóa hẳn.
5. Tải lên nhanh hơn: tệp được ghi vào Drive ngoài khóa, hệ thống không còn tải lại toàn bộ dữ liệu sau mỗi lần tải lên, trình duyệt đọc tệp bằng cách nhanh hơn. Thời gian còn lại chủ yếu là đường truyền (tệp gửi dạng base64 nên nặng hơn tệp gốc khoảng 1/3) và Apps Script ghi vào Drive.

### 14.10 Bản ai-7: tự dọn dữ liệu cho nhẹ

- Bấm “Bỏ qua” một đề xuất AI: dòng đó bị xóa luôn khỏi sheet `AiSuggestions`.
- Thông báo quá 30 ngày bị xóa hẳn khỏi sheet `Notifications`.
- Chạy hàm `installCleanupTrigger` một lần để mỗi ngày (khoảng 2 giờ sáng) hệ thống tự dọn. Hàm `dailyCleanup` chạy tay được, và cũng dọn luôn các đề xuất “skipped” còn sót từ bản cũ.
- Triển khai: dán lại `Ai.gs`, `Code.gs`, `Setup.gs`, New version, `/exec` phải thấy `ai-7`.

## 15. Bản ai-11: mục Nhân sự, leader tạo nhiệm vụ, duyệt 2 cấp

### 15.1 Triển khai
1. Dán lại **tất cả** file `.gs` đã đổi: `Ai.gs`, `Api.gs`, `Auth.gs`, `Code.gs`, `Db.gs`, `Docs.gs`, `Setup.gs`.
2. Chạy hàm **`upgrade`** một lần: thêm cột `gender`, `phone`, `is_deleted` vào sheet `Users`.
3. **Deploy → Manage deployments → bút chì → New version → Deploy**. Mở `/exec` phải thấy `ai-11`.
4. Đưa lại `frontend/app.js` và `frontend/index.html` (phiên bản giao diện 14) lên Cloudflare Pages.

### 15.2 Mục Nhân sự (chỉ Hiệu trưởng)
- Danh sách toàn bộ nhân sự: họ tên, chức vụ, tổ chuyên môn, cơ sở, trạng thái tài khoản, phân quyền. Lọc theo chức vụ, tổ, cơ sở, trạng thái, phân quyền; tìm theo tên, email, số điện thoại.
- Bấm tên → cửa sổ chi tiết (tên, email, năm sinh, giới tính, SĐT, địa chỉ, chức vụ, tổ, cơ sở) với các nút: **Sửa thông tin**, **Lưu phân quyền**, **Tạm dừng / Mở lại truy cập**, **Xóa nhân sự**.
- **Xóa nhân sự**: tài khoản bị khóa vĩnh viễn và ẩn khỏi danh sách; người đó được đưa ra khỏi các nhiệm vụ chưa hoàn thành (không xóa được nếu đang là người thực hiện duy nhất – hãy giao lại trước). Dòng trong sheet `Users` vẫn giữ (`is_deleted = TRUE`) để lịch sử nhiệm vụ cũ hiện đúng tên. Có thể thêm lại người cùng email sau này (mã mới).
- Hiệu trưởng không tự hạ quyền, tạm dừng, xóa hay đổi email đăng nhập của chính mình; hệ thống luôn giữ ít nhất một admin đang hoạt động.
- Mọi người vẫn tự sửa hồ sơ (họ tên, năm sinh, giới tính, SĐT, địa chỉ) ở mục hồ sơ cá nhân.

### 15.3 Leader
- Có thêm các mục: **Tạo nhiệm vụ**, **Đề xuất nhiệm vụ từ AI**, **Giám sát tiến độ** (nhiệm vụ do mình tạo), **Tải văn bản** (tải lên và phân loại). Mục **Nhiệm vụ của tôi** là các nhiệm vụ được giao.
- Với nhiệm vụ do mình tạo: duyệt kết quả, yêu cầu bổ sung, quyết định gia hạn, gia hạn trực tiếp, sửa, xóa (khi chưa hoàn thành). Không bớt được người do Hiệu trưởng thêm vào.
- **Duyệt 2 cấp**: leader duyệt → trạng thái **Chờ Hiệu trưởng duyệt** → Hiệu trưởng duyệt cuối mới thành **Đã hoàn thành**. Hiệu trưởng cũng có thể duyệt thẳng hoặc yêu cầu bổ sung ở bất kỳ bước nào. Nhiệm vụ do Hiệu trưởng tạo vẫn duyệt 1 cấp như cũ.
- Không được: xóa nhiệm vụ của người khác, xóa nhiệm vụ đã hoàn thành (chỉ Hiệu trưởng), xóa văn bản trong kho, quản lý thẻ phân loại/cơ quan ban hành, vào mục Nhân sự và Thống kê.
- Thông báo (tiếp nhận, tiến độ, nộp, xin gia hạn, tin nhắn) của nhiệm vụ do leader tạo được gửi cho leader đó; Hiệu trưởng nhận thông báo khi có kết quả chờ duyệt cuối.
- Đề xuất AI dùng chung: ai giao việc trước thì nhiệm vụ đứng tên người đó; “Bỏ qua” xóa đề xuất với tất cả mọi người.

### 15.4 Danh sách nhiệm vụ
- Mọi danh sách nhiệm vụ hiện: tên (mã, trạng thái), người tạo, người thực hiện, cơ sở, mức ưu tiên, hạn. Chi tiết nhiệm vụ ghi **Người tạo**.
- Bộ lọc có thêm **mức ưu tiên** cho mọi cấp; Hiệu trưởng lọc thêm được theo **người tạo**.

## 16. Bản hs-1: Danh sách công văn (hồ sơ công văn → tệp thành phần)

### 16.1 Vì sao
Trước đây mỗi dòng của sheet công văn chứa nhiều tệp, nên AI không trích xuất riêng từng tệp, và số Idest có lúc bị nhập trùng.
Bản này tách thành **hồ sơ** (một lần nhận trên Idest, mã `HS-năm-số`) và **tệp thành phần** (mỗi tệp là một văn bản `VB-...` trong Kho văn bản, AI đọc riêng).

### 16.2 Triển khai
1. Dán lại các file `.gs` (thêm file mới **HoSo.gs**), rồi **Deploy → Manage deployments → bút chì → New version → Deploy**.
2. Chạy hàm `upgrade()` một lần: tự thêm sheet `HoSo`, `LinhVuc`, `HsReceivers`, các cột mới `hs_id`, `hs_role`, `doc_date` (Documents) và `hs_id` (Tasks), cùng 6 lĩnh vực mặc định.
3. Đưa `frontend/hoso.js` lên cùng các file cũ (index.html đã nạp `hoso.js?v=15`).
4. Mở /exec để kiểm tra phiên bản `hs-1`.

### 16.3 App role
| app_role | Là ai | Quyền thêm |
|---|---|---|
| admin (giao diện: Lãnh đạo) | Hiệu trưởng | Tải công văn, Danh sách công văn, Cài đặt, đổi người phụ trách, xóa hồ sơ |
| secretary (giao diện: Văn thư) | Văn thư | Toàn bộ quyền của staff, cộng Tải công văn, Danh sách công văn, thêm/sửa/xóa tệp thành phần |
| leader (giao diện: Quản lý) | Tổ trưởng, Phó hiệu trưởng… | Nếu có tên trong Cài đặt → Người được tiếp nhận hồ sơ: thấy Danh sách công văn, Công văn tôi phụ trách, nhận phụ trách (mỗi hồ sơ một người), giao việc |
| staff (giao diện: Nhân viên) | Giáo viên, nhân viên | Không đổi |
Gán `secretary` ở mục Nhân sự (hoặc cột `app_role` trong sheet Users).

### 16.4 Quy tắc
- Không cho tạo hai hồ sơ cùng số Idest (bỏ qua khoảng trắng, hoa thường). Cấp trên gửi thêm tệp → mở hồ sơ cũ, bấm “+ Thêm tệp”.
- Mỗi hồ sơ có đúng một văn bản chính; ngày văn bản và cơ quan của hồ sơ lấy từ văn bản chính.
- Tệp vào Kho văn bản khi bấm “Xác nhận và tạo hồ sơ” (tệp thêm sau: khi bấm “Lưu và đưa vào kho”), được xếp vào thư mục cơ quan ban hành / loại văn bản như văn bản thường.
- Trạng thái hồ sơ: Chờ xác nhận (chưa có leader) → Đang thực hiện (leader đã nhận) → Đã giao việc (đã có nhiệm vụ).
- Xóa tệp hoặc xóa hồ sơ: tệp bị gỡ khỏi kho (Drive vào thùng rác 30 ngày); nhiệm vụ đã giao giữ nguyên.
- Bỏ quyền tiếp nhận của một leader: hồ sơ người đó đang phụ trách giữ nguyên, Hiệu trưởng tự đổi nếu cần.
- Thẻ loại văn bản và cơ quan ban hành chuyển từ mục Tải văn bản sang mục Cài đặt.
- Số đến do văn thư nhập theo Idest (chỉ gồm chữ số). Khi giao việc từ hồ sơ, các tệp của hồ sơ được đính kèm sẵn và có thể thêm văn bản khác trong Kho văn bản.
- Menu đổi tên: “Giám sát tiến độ” thành “Giám sát nhiệm vụ”; bỏ ô tìm kiếm ở thanh trên cùng.

## 17. Bản hs-2: nút “Lưu” và trạng thái “Chờ AI đọc”

### 17.1 Vì sao
AI đọc tệp thành phần mất thời gian, văn thư phải chờ mới tạo được hồ sơ. Bản này cho phép lưu hồ sơ lại để tải công văn khác trong lúc AI đọc.

### 17.2 Cách dùng
- Ở **Tải công văn**, sau khi nhập số Idest, số đến và tải tệp lên, văn thư bấm **Lưu** (không cần chờ AI, chưa cần chọn lĩnh vực).
  Hồ sơ được cấp mã ngay, số Idest được giữ chỗ (không ai tạo trùng được), trang trống để tải công văn tiếp theo.
- Hồ sơ đã lưu có trạng thái **Chờ AI đọc**; Danh sách công văn hiện tiến độ “AI đã đọc x/y tệp”, rồi “Chờ văn thư xác nhận” khi AI đọc xong.
- Khi AI đọc xong, mở hồ sơ, kiểm tra/sửa từng tệp, chọn lĩnh vực rồi bấm **Xác nhận và tạo hồ sơ**: tệp vào Kho văn bản, hồ sơ chuyển **Chờ xác nhận** và người được tiếp nhận nhận thông báo.
- Tổng quan của văn thư liệt kê hồ sơ đang chờ AI và hồ sơ đã đọc xong cần xác nhận.
- Nút “Xác nhận và tạo hồ sơ” ở trang Tải công văn vẫn dùng được như trước khi AI đã đọc xong.

### 17.3 Quy tắc
- Hồ sơ Chờ AI đọc chỉ văn thư và Hiệu trưởng thấy; quản lý chưa thấy, chưa nhận phụ trách và Hiệu trưởng chưa chọn người phụ trách được.
- Sửa tệp trong hồ sơ Chờ AI đọc không đưa lẻ tệp vào kho; tất cả tệp vào kho cùng lúc khi xác nhận.
- Bộ hẹn giờ AI (`installAiTrigger`) nay đọc liên tục tới khoảng 4 phút mỗi lượt (trước đây 3 tệp mỗi lượt), nên hồ sơ đã lưu vẫn được đọc tiếp khi văn thư đóng trang.

### 17.4 Triển khai
1. Dán lại `Code.gs`, `Api.gs`, `HoSo.gs`, `Ai.gs` → Deploy → Manage deployments → bút chì → New version → Deploy. Không cần chạy `upgrade()` (không có sheet hay cột mới).
2. Đưa `frontend/app.js`, `frontend/hoso.js`, `frontend/index.html` lên Cloudflare Pages (index.html nạp `?v=16`).
3. Mở /exec để kiểm tra phiên bản `hs-2`.

### 17.5 Bản hs-3 (sửa lỗi)
- **Lỗi đã sửa:** bấm “Lưu” đúng lúc AI đang đọc một tệp thì khi AI ghi kết quả, tệp bị trả về trạng thái “đang tải dở” (hồ sơ còn 0 tệp). Nguyên nhân: thay đổi chưa được ghi hẳn xuống Sheet trước khi nhả khóa. Nay mọi thao tác ghi đều gọi `SpreadsheetApp.flush()` trước khi nhả khóa (Code.gs và Ai.gs).
- Hiệu trưởng được xác nhận hồ sơ đã lưu như văn thư (khi văn thư vắng); Tổng quan của Hiệu trưởng liệt kê hồ sơ AI đã đọc xong đang chờ xác nhận.
- Triển khai: dán lại `Code.gs`, `Ai.gs` → New version → Deploy; đưa `frontend/app.js` lên Cloudflare Pages. /exec báo phiên bản `hs-3`.
- Hồ sơ đã bị lỗi trước bản này (hồ sơ “Chờ AI đọc” có 0 tệp, còn tệp hiện lại ở trang Tải công văn): Hiệu trưởng xóa hồ sơ đó rồi văn thư bấm “Lưu” lại; hoặc sửa ô `hs_id` của tệp trong sheet Documents thành mã hồ sơ rồi chạy `clearCache()`.

### 17.6 Trạng thái “Chờ tạo hồ sơ”
- Hồ sơ đã lưu hiện **Chờ AI đọc** khi AI còn đang đọc, rồi tự đổi thành **Chờ tạo hồ sơ** khi AI đã đọc xong mọi tệp (văn thư hoặc Hiệu trưởng bấm “Xác nhận và tạo hồ sơ”).
- Chỉ đổi giao diện (`frontend/hoso.js`, `frontend/app.js`, `frontend/index.html` nạp `?v=17`); máy chủ vẫn lưu trạng thái `Chờ AI đọc` cho cả hai, không cần cập nhật Apps Script.

## 18. Bản hs-4: Bảng tin, xem văn bản ở tab mới, đổi tên tệp

### 18.1 Tính năng
- **Bảng tin** (tệp mới `backend/BangTin.gs`, `frontend/bangtin.js`): văn thư bấm “+ Tạo thông báo” ở Tổng quan; thông báo gửi vào mục Thông báo của mọi người (trừ người đăng, ghi một lần cho tất cả) và hiện ở mục Bảng tin trên Tổng quan của mọi cấp. Tự xóa sau 30 ngày (ẩn ngay khi hết hạn; `dailyCleanup` và mỗi lần đăng mới xóa hẳn khỏi sheet `Announcements` cùng thông báo chuông đi kèm). Văn thư xóa được thông báo của mình, Hiệu trưởng xóa được mọi thông báo.
- **Xem văn bản**: bấm tên văn bản (Kho văn bản, tài liệu trong nhiệm vụ, tệp trong hồ sơ, tệp đính kèm nhiệm vụ) mở trình xem Google Drive ở tab mới; nút ⬇ bên cạnh để tải xuống.
- **Đổi tên tệp thành phần**: nút “✎ Đổi tên” trên mỗi thẻ tệp (ngay sau khi chọn tệp, cả khi AI đang đọc, và trong chi tiết hồ sơ). Giữ nguyên đuôi tệp; đổi cả tên trong Drive.
- **Tổng quan**: mọi danh sách hiện tối đa 5 mục, nhiều hơn thì cuộn trong khung; Bảng tin có “Xem tất cả (n)” để mở hết.
- Bỏ các dòng chú thích dưới tiêu đề trang Giao nhiệm vụ, Đề xuất nhiệm vụ từ AI, Tải công văn và Cài đặt.

### 18.2 Triển khai
1. Apps Script: dán lại `Code.gs`, `Db.gs`, `Api.gs`, `HoSo.gs`, `Setup.gs` và **thêm tệp mới `BangTin.gs`** (+ → Script → đặt tên `BangTin`).
2. Chạy `upgrade()` một lần để tạo sheet `Announcements`.
3. Triển khai → Quản lý các tùy chọn triển khai → bút chì → Phiên bản mới → Triển khai. Mở /exec, phải thấy phiên bản `hs-4`.
4. Cloudflare Pages: tải lên `frontend/index.html`, `app.js`, `hoso.js`, `style.css` và **tệp mới `bangtin.js`** (index.html nạp `?v=20`).
5. Nên bật `installCleanupTrigger()` (nếu chưa bật) để thông báo hết hạn được xóa hẳn hằng ngày.

## 19. Bản hs-5: AI đọc nhanh hơn, menu nhóm, chọn nhận đề xuất nhiệm vụ

### 19.1 Tính năng
- **AI đọc nhanh hơn**:
  - Website gửi nhiều tệp cho AI đọc cùng lúc (mặc định 3, chỉnh bằng Script property `AI_PARALLEL`, tối đa 10).
  - Tệp trong hồ sơ công văn và văn bản không chọn nhận đề xuất: AI chỉ trích 6 thông tin (loại, cơ quan, số ký hiệu, ngày, trích yếu, độ tin cậy), không tìm nhiệm vụ.
  - Đọc xong mỗi tệp, máy chủ chỉ trả về văn bản đó thay vì toàn bộ dữ liệu.
  - Gemini dùng mức suy nghĩ thấp (Script property `AI_THINKING`, mặc định `low`).
  - Gemini báo bận (429/500/503/504) thì chờ 2 giây, 6 giây rồi thử lại ngay. Có `GEMINI_MODEL_FALLBACK` thì lần thử cuối dùng model đó.
- **Menu nhóm**: mục lớn **Nhiệm vụ** (Tạo nhiệm vụ, Đề xuất nhiệm vụ từ AI, Giám sát nhiệm vụ, Nhiệm vụ của tôi), **Công văn** (Tải công văn, Danh sách công văn, Công văn tôi phụ trách), **Văn bản** (Tải văn bản, Kho văn bản). Bấm mục lớn để mở/đóng danh sách; nhóm chứa trang đang xem tự mở. Nhóm chỉ có một mục (văn thư, nhân viên) hiện như mục thường. Nhóm đang đóng mà có việc chờ thì hiện chấm xanh.
- **Ô “Nhận đề xuất nhiệm vụ từ AI cho văn bản tải lên”** ở trang Tải văn bản (Hiệu trưởng, quản lý). Chỉ văn bản được đánh dấu mới được AI tìm nhiệm vụ và tạo đề xuất.
- **Ai duyệt văn bản nấy**: văn bản Hiệu trưởng hoặc quản lý tải lên thì chính người đó duyệt phân loại và nhận đề xuất nhiệm vụ. Văn bản nhân viên, văn thư tải lên (hoặc người tải không còn là quản lý) do Hiệu trưởng duyệt.

### 19.2 Script properties mới (đều không bắt buộc)
| Tên | Giá trị | Mặc định |
|---|---|---|
| `AI_PARALLEL` | số tệp đọc cùng lúc, 1–10 | 3 |
| `AI_THINKING` | `minimal`, `low`, `medium`, `high` hoặc `default` (không gửi, để model tự chọn) | `low` |
| `GEMINI_MODEL_FALLBACK` | model dự phòng khi model chính quá tải, ví dụ `gemini-3.5-flash-lite` | (trống) |

Nếu model không nhận mức suy nghĩ, hệ thống tự gọi lại không kèm mức suy nghĩ. Hãy chạy `aiSelfTest()` sau khi đổi các giá trị này.

### 19.3 Triển khai
1. Apps Script: dán lại `Code.gs`, `Db.gs`, `Api.gs`, `Docs.gs`, `Ai.gs`, `Setup.gs`.
2. Chạy `upgrade()` một lần để thêm cột `ai_sug` vào sheet `Documents`.
3. (Tùy chọn) Thêm Script properties ở mục 19.2.
4. Triển khai → Quản lý các tùy chọn triển khai → bút chì → Phiên bản mới → Triển khai. Mở /exec, phải thấy phiên bản `hs-5`.
5. Cloudflare Pages: tải lên `frontend/index.html`, `app.js`, `style.css` (index.html nạp `?v=21`).

Lưu ý: đề xuất nhiệm vụ đang chờ của văn bản cũ do quản lý tự tải lên giờ chỉ quản lý đó thấy; văn bản cũ do nhân viên tải lên chỉ Hiệu trưởng thấy.

## 20. Bản hs-6: nhiều người nộp cùng lúc không phải chờ nhau

### 20.1 Thay đổi
- Mọi thao tác ghi vẫn xếp hàng qua một khóa chung để Google Sheet không bị ghi đè. Trước đây việc lưu tệp lên Drive (chậm nhất, 1–3 giây/tệp) nằm trong khóa nên người sau phải chờ người trước lưu xong tệp.
- Nay tệp đính kèm của **nộp kết quả, cập nhật tiến độ, giao nhiệm vụ, sửa nhiệm vụ, giao việc từ đề xuất AI** được lưu lên Drive **trước** khi xin khóa (tên tạm `tmp_...` ở thư mục gốc). Trong khóa chỉ ghi Sheet. Sau khi nhả khóa, tệp được chuyển vào thư mục nhiệm vụ và đặt tên chính thức như cũ.
- Thao tác bị từ chối (không có quyền, nhiệm vụ đã hoàn thành...) thì tệp đã lưu tự vào thùng rác.
- **Phân loại văn bản, xác nhận hồ sơ công văn, sửa tệp trong hồ sơ**: thư mục cơ quan/loại được tìm trong khóa (nhớ trong bộ đệm 6 giờ), việc chuyển tệp làm sau khi nhả khóa. Xác nhận hồ sơ nhiều tệp không còn giữ khóa lâu.
- **Xóa văn bản, bỏ tệp khi sửa nhiệm vụ**: bỏ tệp vào thùng rác sau khi nhả khóa.
- Thư mục trong bộ đệm bị xóa hoặc đổi trên Drive thì hệ thống tự tìm lại. `dailyCleanup` chuyển lại các tệp văn bản đã vào kho mà còn kẹt ở thư mục tạm (nếu có).
- Thời gian giữ khóa mỗi lượt nộp giảm từ vài giây xuống dưới 1 giây.

### 20.2 Triển khai
1. Apps Script: dán lại `Code.gs`, `Api.gs`, `Docs.gs`, `Setup.gs`. Không cần chạy `upgrade()`.
2. Triển khai → Quản lý các tùy chọn triển khai → bút chì → Phiên bản mới → Triển khai. Mở /exec, phải thấy phiên bản `hs-6`.
3. Không cần cập nhật Cloudflare (giao diện không đổi).
