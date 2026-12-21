# Hệ thống Theo dõi & Đánh giá Thi đua — Trường THPT Nguyễn Du (Tỉnh Ninh Bình)

Ứng dụng web theo dõi nền nếp học sinh, thống kê học tập (Sổ đầu bài) và tự động đánh giá xếp hạng thi đua theo Tuần, Tháng (9 tháng), Từ ngày đến ngày, Học kỳ I (Tuần 1–18 + Dự phòng HKI), Học kỳ II (Tuần 19–35 + Dự phòng HKII) và Cả năm (HKII hệ số 2).

## Thành phần gói triển khai
- `index.html`: Toàn bộ ứng dụng web (đã nhúng sẵn 26 lớp, 1.087 học sinh, 26 GVCN và tài khoản Quản trị viên Nguyễn Thị Hồng Hạnh năm học 2026–2027).
- `vercel.json`: Cấu hình định tuyến tĩnh chuẩn cho Vercel.
- `Code.gs`: Mã Google Apps Script lưu trữ dữ liệu theo dòng trên Google Sheets (đồng bộ đa thiết bị giữa Admin và các GVCN trực tuần).

## Bước 1: Đẩy mã nguồn lên GitHub
1. Tạo Repository mới trên GitHub (ví dụ: `thi-dua-thpt-nguyen-du`).
2. Tải lên 2 tệp `index.html` và `vercel.json` (có thể tải kèm `Code.gs` và `README.md` để lưu trữ).

## Bước 2: Kết nối và xuất bản trên Vercel
1. Đăng nhập [Vercel](https://vercel.com) bằng tài khoản GitHub.
2. Chọn **Add New -> Project** -> Chọn repository `thi-dua-thpt-nguyen-du`.
3. Giữ nguyên Framework Preset là **Other** -> Nhấn **Deploy**.
4. Sau khoảng 20 giây, Vercel sẽ cấp đường link chính thức (ví dụ: `https://thi-dua-thpt-nguyen-du.vercel.app`).

## Bước 3: Kích hoạt đồng bộ đám mây (Google Apps Script + Google Sheets)
1. Tạo một Google Sheet mới tên `KHO_DU_LIEU_THI_DUA_THPT_NGUYEN_DU`.
2. Chọn **Tiện ích mở rộng -> Apps Script**, dán nội dung tệp `Code.gs` và bấm **Lưu**.
3. Chọn **Triển khai -> Tùy chọn triển khai mới -> Ứng dụng web**:
   - **Thực thi với tư cách**: Tôi (Me)
   - **Người có quyền truy cập**: Bất kỳ ai (Anyone)
4. Sao chép đường link Web App (kết thúc bằng `/exec`).
5. Đăng nhập ứng dụng bằng tài khoản Quản trị viên (`honghanh@c3nguyendu.edu.vn`, mật khẩu mặc định `Nguyendu1976@`), vào tab **Khai báo & Quản trị -> Cấu hình Đồng bộ Cloud**, dán URL `/exec` và lưu lại.
