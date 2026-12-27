# Học viên PT

App điện thoại cho PT quản lý học viên, code theo bản thiết kế 9 màn hình (nền tối, nhấn xanh chanh). App độc lập; chỉ lấy dữ liệu học viên cũ từ PTSp một lần qua script chuyển dữ liệu.

## Tính năng

| Màn hình | Đường dẫn | Làm được gì |
| --- | --- | --- |
| Danh sách học viên | `/` | Tìm theo tên/SĐT, lọc Đang tập / Sắp hết / Bảo lưu, thanh tiến độ gói, nhãn lịch hôm nay |
| Thêm / sửa học viên | `/hoc-vien/moi`, `/hoc-vien/:id/sua` | Tên, SĐT, Zalo/Facebook, năm sinh, cân nặng ban đầu, mục tiêu; gói 30/60/90/180 ngày hoặc tự nhập, tự tính ngày hết hạn |
| Hồ sơ | `/hoc-vien/:id` | Gọi/nhắn, gói còn bao nhiêu ngày, nút Gia hạn / Bảo lưu, cân nặng, buổi tiếp theo theo giáo án, lịch sử gần đây |
| Gói tập | `/hoc-vien/:id/goi-tap` | **Gia hạn** (cộng nối tiếp hạn cũ; hết hạn rồi thì tính từ hôm nay), **bảo lưu** (cộng lùi hạn đúng số ngày nghỉ), quay lại tập sớm thì trả ngày chưa dùng, lịch sử gói |
| Lịch tập | `/lich` | Tuần T2–CN, lên lịch với **giáo án soạn sẵn**, lặp lại hằng tuần, huỷ riêng 1 buổi của lịch lặp |
| Giáo án | `/giao-an`, `/giao-an/:id` | Soạn sẵn các buổi (bài, set, rep, kg gợi ý), **Đổi bài** với gợi ý bài thay thế, đổi thứ tự, nhân bản, có 4 giáo án mẫu |
| Buổi tập | `/buoi-tap`, `/hoc-vien/:id/tap` | Bài đổ sẵn từ giáo án; đổi / bỏ / thêm bài ngay lúc tập; tích ✓ set tự điền tạ theo giáo án và **tự chạy đồng hồ nghỉ** (60s–3 phút, ±15s, rung + kêu khi hết giờ); lưu nháp liên tục; tuỳ chọn ghi các bài đã đổi ngược vào giáo án |
| Cân nặng | `/hoc-vien/:id/can-nang` | Ghi theo ngày, biểu đồ, nhật ký tăng/giảm |
| Tài khoản | `/tai-khoan` | Xác minh email, đổi mật khẩu, đăng xuất, xoá tài khoản |
| Dinh dưỡng | `/dinh-duong` | Lấy từ PTSp: **Chỉ tiêu** (calo/đạm/béo/carb theo cân nặng mới nhất, chiều cao, tuổi, giới, số buổi/tuần), **Thực đơn** theo mục tiêu × ngân sách (đổi món, chỉnh khẩu phần, lưu theo học viên), **Thực phẩm** (macro, so giá đạm chợ Việt), **Bổ sung**; xuất ảnh gửi học viên |
| Lịch sử | `/hoc-vien/:id/lich-su` | Lịch tháng đánh dấu ngày tập, lọc buổi tập / cân nặng / gói tập, xem chi tiết từng set |

## Chạy thử

```bash
npm install
cp .env.example .env.local    # Windows: copy .env.example .env.local — rồi điền config Firebase
npm run dev                   # http://localhost:5180
```

## Cài Firebase

App chạy chung project Firebase **PTSP** (`ptsp-d8402`) với app PTSp cũ, web riêng ở site Hosting `hocvien-pt`.

1. Chép config Web app của project PTSP vào `.env.local` (Firebase Console → Project settings → Your apps).
2. Authentication → Email/Password đã bật sẵn từ PTSp; dùng luôn tài khoản PT cũ.
3. Deploy:
   ```bash
   npm install
   npx firebase login
   npm run deploy            # build + firestore:rules + hosting:hocvien
   ```

`firestore.rules` ở repo này là bản rules **duy nhất** của project: gồm luật app mới (`hocvien/{uid}/…`) và giữ nguyên luật PTSp. Đừng deploy rules từ repo PTSp nữa, sẽ ghi đè mất phần app mới.

## Đăng nhập

Ai cũng tự tạo được tài khoản bằng email + mật khẩu ở màn đăng nhập; mỗi người chỉ thấy dữ liệu dưới `hocvien/{uid}/` của mình. Trang `/tai-khoan`: xác minh email, đổi mật khẩu, đăng xuất, xoá tài khoản. Hai tài khoản PTSp không có nút xoá vì dùng chung đăng nhập với app cũ; nút chép từ PTSp chỉ hiện với hai tài khoản này.

**Bật Google** (nút đang ẩn cho tới khi làm đủ 4 bước):

1. Firebase Console → Authentication → Sign-in method → bật Google.
2. Authentication → Settings → Authorized domains → thêm `hocvien-pt.web.app`.
3. Google Cloud Console → APIs & Services → Credentials → OAuth client "Web client (auto created by Google Service)" → Authorized redirect URIs → thêm `https://hocvien-pt.web.app/__/auth/handler`. Thiếu bước này thì iPhone báo `redirect_uri_mismatch`.
4. Đặt `VITE_GOOGLE_LOGIN=1` trong `.env.local` rồi deploy lại.

Nếu sau này thêm service worker, phải bỏ qua đường dẫn `/__/`, không thì đăng nhập Google ra màn trắng (lỗi đã gặp ở MyWallet).

**Chạy thử không đụng dữ liệu thật** (cần Java):

```bash
npx firebase emulators:start --project demo-hocvien --only auth,firestore
npm run dev:emu        # cửa sổ khác
npm run test:rules     # kiểm tra tài khoản này không đọc được dữ liệu tài khoản kia
```

## Chuyển học viên từ PTSp sang

Script chỉ **đọc** PTSp, không sửa gì bên đó. Lấy: tên, SĐT, mục tiêu + chấn thương, năm sinh (từ tuổi), thời hạn học → gói tập theo ngày, cân nặng trong các lần đánh giá → log cân nặng. Không lấy giáo án, log buổi tập, dinh dưỡng.

1. Tải key Service Account của **cả hai** project (Firebase Console → Project settings → Service accounts → Generate new private key), để vào thư mục này. File `*service-account*.json` đã được gitignore.
2. Lấy UID tài khoản PT bên PTSp và UID tài khoản app mới (Authentication → Users).
3. Chạy thử, xem danh sách sẽ chép:
   ```bash
   npm run import:ptsp -- --nguon=ptsp-service-account.json --dich=hocvien-service-account.json --pt=<UID_PTSp> --uid=<UID_app_moi>
   ```
4. Đúng rồi thì thêm `--ghi` để chép thật. Mặc định chỉ chép học viên **còn hạn**; thêm `--tat-ca` để lấy cả người đã hết hạn. Chạy lại nhiều lần không bị trùng.

## Dữ liệu (Firestore)

```
hocvien/{uid}/
  clients/{id}               học viên + gói hiện tại (pkg) + bảo lưu gần nhất (pause)
                             + giới tính, chiều cao, nutritionPrefs (món quen, món đổi, khẩu phần)
    events/{id}              lịch sử gói: đăng ký, gia hạn, bảo lưu
    weights/{YYYY-MM-DD}     cân nặng, mỗi ngày một số
  plans/{id}                 giáo án: tên + danh sách bài
  appointments/{id}          lịch: học viên, giáo án, ngày, giờ, lặp theo thứ
  workouts/{id}              buổi tập đã xong: từng bài, từng set
```

Firestore bật cache offline: phòng gym sóng yếu vẫn ghi được, có mạng lại tự đồng bộ.

## Stack

React 19 · TypeScript · Vite 7 · Tailwind CSS v4 · Firebase (Auth + Firestore) · React Router 7 · lucide-react · zustand (trang Dinh dưỡng)

Code Dinh dưỡng chép từ PTSp nằm trong `src/nutrition/`, import bằng `@/…` như bản gốc; `src/nutrition/store/` là lớp nối sang dữ liệu `hocvien/{uid}/…`.
