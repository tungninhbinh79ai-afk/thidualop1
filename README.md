# Hệ thống theo dõi và đánh giá thi đua các lớp — Trường THPT Nguyễn Du

## Hướng dẫn triển khai đồng bộ triệt để trên mọi thiết bị và trình duyệt (GitHub + Vercel + Google Sheets)

### Bước 1: Tạo kho dữ liệu Google Sheets & Apps Script
1. Tạo Google Sheet mới đặt tên `KHO_DU_LIEU_THI_DUA_THPT_NGUYEN_DU`.
2. Vào **Tiện ích mở rộng -> Apps Script**, dán toàn bộ nội dung tệp `Code.gs` (phiên bản V3 Read-Merge-Write) và bấm **Lưu**.
3. Chọn **Triển khai -> Tùy chọn triển khai mới -> Ứng dụng web**:
   - **Thực thi với tư cách**: Tôi (Me)
   - **Người có quyền truy cập**: Bất kỳ ai (Anyone)
4. Sao chép đường link Web App (kết thúc bằng `/exec`).

### Bước 2: Đẩy lên GitHub & Kết nối Vercel (Không lỗi CORS trên mọi trình duyệt)
1. Tải toàn bộ thư mục giải nén (`index.html`, `vercel.json`, `api/sync.js`, `Code.gs`, `README.md`) lên repository GitHub.
2. Trên **Vercel -> Project Settings -> Environment Variables**, thêm 1 biến môi trường duy nhất:
   - **Name**: `GAS_WEBAPP_URL`
   - **Value**: Dán URL `/exec` ở Bước 1.
3. Nhấn **Redeploy** trên Vercel.

### Kết quả sau khi hoàn tất Bước 2
- **Mọi thiết bị (điện thoại Android, iPhone, máy tính) và mọi trình duyệt (Chrome, Safari, Edge, Zalo)** khi mở link Vercel sẽ **tự động kết nối qua `/api/sync`**, không bao giờ bị lỗi CORS và không cần nhập lại URL trên từng máy.
- Mật khẩu mới sau lần đăng nhập đầu tiên và toàn bộ dữ liệu theo dõi nền nếp / Sổ đầu bài / thi đua được **hợp nhất thông minh (Read-Merge-Write)** theo thời gian thực trên Google Sheets.
