# Hướng Dẫn Cài Đặt Android Home Screen Widget — Sale Update

Tài liệu này hướng dẫn cách build, cài đặt và sử dụng **Widget Màn Hình Chính Android (4×3)** cho ứng dụng **Sale Update** trên điện thoại **Samsung Android (One UI)**.

---

## 1. Kiến trúc giải pháp

Hệ thống gồm 3 thành phần phối hợp gọn nhẹ, **không làm thay đổi** dữ liệu, database hay giao diện nghiệp vụ hiện có của Sale Update:

1. **Backend API bảo mật (`/api/widget/*` trong `server.ts` & `server/widgetService.ts`)**:
   - Đọc trực tiếp nguồn dữ liệu thật của Sale Update: **Google Sheets** (`Doanh Số Tháng`, `Tổng Hợp SB`, `Tổng Hợp TB`, `3/4 Ngành Hàng`, `KH Đạt Chuẩn`, `KPI Kích Hoạt`, `Tổng hợp thi đua`) và **Firebase Firestore** (`user_permissions`, `app_settings/sales_cycle`, `competition_programs`).
   - Tái sử dụng đúng công thức Trang Chủ (doanh số, tỷ lệ hoàn thành, ngành đạt tiến độ, kích hoạt 3N/4N/KH chuẩn/HRC, trưng bày có phí/tự nhiên, thi đua).
   - Cấp token Bearer ký HMAC-SHA256 (hạn 7 ngày, có thu hồi khi đăng xuất) và áp dụng **phân quyền nghiêm ngặt (RBAC)** trên server: nhân viên chỉ xem được số liệu của chính mình, Admin/OM/MKT Sup xem toàn đội hoặc lọc từng nhân viên.

2. **Tích hợp tối thiểu trên PWA (`src/components/AndroidWidgetModal.tsx` & `src/App.tsx`)**:
   - Hỗ trợ mở đúng phân hệ từ Widget qua URL `?tab=trangchu|doanhso|kichhoat|trungbay|thidua|chamcong`.
   - Bổ sung nút **Widget Android** trong mục **Thêm → Tiện ích nhanh** trên di động để tạo mã ghép nối dùng 1 lần (hiệu lực 5 phút).

3. **Ứng dụng Android bổ trợ (`/android-widget/`)**:
   - Viết bằng **Kotlin + Jetpack Glance + AppWidget + WorkManager**, tương thích Samsung One UI.
   - Kích thước mặc định **4×3**, cho phép kéo giãn ngang/dọc, hỗ trợ **Sáng/Tối** theo hệ thống.
   - Chỉ lưu mã phiên trong **Android Keystore (`EncryptedSharedPreferences`)** — **không lưu mật khẩu** trên điện thoại.
   - Tự động cập nhật định kỳ **15 hoặc 30 phút**, có nút làm mới thủ công (`↻`), hiển thị dữ liệu đệm khi mất mạng và xóa sạch cache khi đăng xuất hoặc đổi tài khoản.

> **Lưu ý về file APK/AAB:** Môi trường máy chủ tạo mã nguồn hiện không cài đặt **JDK / Gradle / Android SDK**, nên không thể biên dịch trực tiếp file `.apk`/`.aab` tại đây. Toàn bộ mã nguồn Android hoàn chỉnh đã sẵn sàng trong thư mục `/android-widget/` kèm workflow GitHub Actions để tạo APK tự động.

---

## 2. Cách tạo file cài đặt APK (chọn 1 trong 2 cách)

### Cách A — Tự động qua GitHub Actions (không cần cài Android Studio)
1. Đẩy mã nguồn dự án lên kho **GitHub** của bạn.
2. Vào tab **Actions** → chọn workflow **Build Android Widget APK & AAB**.
3. Nhấn **Run workflow** và chờ khoảng 3–5 phút.
4. Tải xuống artifact **`sale-update-widget-debug-apk`**, giải nén lấy file `app-debug.apk`.

### Cách B — Build trực tiếp bằng Android Studio
1. Mở **Android Studio** → chọn **Open** → trỏ tới thư mục `android-widget`.
2. Đợi Gradle đồng bộ xong.
3. Vào menu **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. File APK được tạo tại `android-widget/app/build/outputs/apk/debug/app-debug.apk`.

---

## 3. Cài đặt lên điện thoại Samsung Android

1. Chép file `app-debug.apk` vào điện thoại Samsung (hoặc tải trực tiếp từ GitHub Actions).
2. Mở file APK → nếu máy hỏi quyền, bật **Cho phép từ nguồn này** → nhấn **Cài đặt**.
3. Sau khi cài xong, mở ứng dụng **Sale Update Widget**.

---

## 4. Đăng nhập hoặc ghép nối tài khoản

Bạn có 2 cách kết nối an toàn (mật khẩu chỉ gửi qua HTTPS để xác thực và không lưu trên máy):

- **Cách 1 (Đăng nhập trực tiếp):** Nhập Email & Mật khẩu Sale Update trong ứng dụng **Sale Update Widget** → nhấn **Đăng nhập & Đồng bộ**.
- **Cách 2 (Ghép nối nhanh từ PWA):**
  1. Mở ứng dụng **Sale Update (PWA)** trên điện thoại → nhấn **Thêm → Widget Android**.
  2. Nhập mật khẩu xác nhận → nhấn **Tạo mã ghép nối Widget** (mã có hiệu lực 5 phút, chỉ dùng được 1 lần).
  3. Nhấn **Mở ứng dụng Widget & ghép nối** (hoặc sao chép mã dán vào ứng dụng Widget).

---

## 5. Thêm Widget 4×3 lên màn hình chính Samsung (One UI)

- **Cách nhanh:** Trong ứng dụng **Sale Update Widget**, nhấn **Ghim Widget 4×3 lên màn hình chính**.
- **Cách thủ công:**
  1. Nhấn giữ vùng trống trên màn hình chính Samsung.
  2. Chọn **Widget** → tìm **Sale Update – Tổng Quan** (cỡ **4×3**).
  3. Kéo thả ra màn hình chính; nhấn giữ Widget để kéo giãn kích thước theo ý muốn.

---

## 6. Mẹo tối ưu trên Samsung One UI

Để Android không tạm dừng lịch đồng bộ ngầm 15–30 phút của Widget:
- Vào **Cài đặt → Ứng dụng → Sale Update Widget → Pin → chọn "Không hạn chế" (Unrestricted)**.

---

## 7. Bảo mật đã áp dụng

- Toàn bộ kết nối mạng chỉ dùng **HTTPS**, chặn HTTP không mã hóa (`cleartextTrafficPermitted="false"`).
- **Không** chứa mật khẩu admin, private key, hay Service Account trong APK.
- Token phiên lưu mã hóa bằng **Android Keystore (`EncryptedSharedPreferences`)**; **không** lưu mật khẩu gốc trên máy.
- Kiểm tra phân quyền (RBAC) hoàn toàn ở **backend**: tài khoản nhân viên luôn bị khóa vào dữ liệu cá nhân, từ chối `403` nếu cố truy vấn dữ liệu người khác.
- Đăng xuất hoặc đổi tài khoản sẽ **thu hồi token trên server** và **xóa ngay toàn bộ dữ liệu đệm** trên Widget.
- API `/api/widget/*` không mở CORS wildcard (`*`) và có giới hạn tần suất (rate limit) chống dò mật khẩu.
