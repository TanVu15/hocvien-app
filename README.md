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
| Lịch sử | `/hoc-vien/:id/lich-su` | Lịch tháng đánh dấu ngày tập, lọc buổi tập / cân nặng / gói tập, xem chi tiết từng set |

## Chạy thử

```bash
npm install
cp .env.example .env.local    # Windows: copy .env.example .env.local — rồi điền config Firebase
npm run dev                   # http://localhost:5180
```

## Cài Firebase

1. Tạo project mới tại Firebase Console, thêm Web app, chép config vào `.env.local`.
2. Bật **Authentication → Email/Password**, tạo tài khoản cho PT.
3. Bật **Firestore Database** (vùng `asia-southeast1` cho gần).
4. Deploy rules và web:
   ```bash
   npm run build
   firebase use --add          # chọn project vừa tạo
   firebase deploy --only firestore:rules,hosting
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
    events/{id}              lịch sử gói: đăng ký, gia hạn, bảo lưu
    weights/{YYYY-MM-DD}     cân nặng, mỗi ngày một số
  plans/{id}                 giáo án: tên + danh sách bài
  appointments/{id}          lịch: học viên, giáo án, ngày, giờ, lặp theo thứ
  workouts/{id}              buổi tập đã xong: từng bài, từng set
```

Firestore bật cache offline: phòng gym sóng yếu vẫn ghi được, có mạng lại tự đồng bộ.

## Stack

React 19 · TypeScript · Vite 7 · Tailwind CSS v4 · Firebase (Auth + Firestore) · React Router 7 · lucide-react
