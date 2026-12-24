# erd-studio

Ứng dụng vẽ mô hình ERD (Chen và Crow's Foot), chạy trên Windows và Mac.

- `web/index.html`: toàn bộ giao diện và chức năng. Sửa ở đây.
- `app/`: bản đóng gói trong ứng dụng, tạo bằng `python3 sync.py`.
- `web/account.js`, `web/auth.js`, `web/api/`: chỉ dành cho bản web trên Vercel (đăng nhập Google hoặc email kèm mã OTP, đồng bộ sơ đồ theo tài khoản). Vercel build được dù Root Directory là `web` hay gốc kho (`vercel.json` và `api/` ở gốc dành cho trường hợp sau), cần một kho Blob riêng tư nối vào dự án và Google Client ID (trong `web/api/_lib.js` hoặc biến `GOOGLE_CLIENT_ID`). Mã OTP gửi qua Gmail bằng hai biến môi trường `GMAIL_USER` và `GMAIL_APP_PASSWORD` (mật khẩu ứng dụng của Google, không bao giờ ghi vào mã).
- App đã cài tải `app/index.html` từ nhánh `main` khi mở, sau đó kiểm tra lại mỗi 2 phút và khi quay lại cửa sổ. Có bản mới thì tự đổi khi bạn ngừng tay, giữ nguyên sơ đồ đang mở và lịch sử hoàn tác.

## Phát hành bản cập nhật

1. Sửa `web/index.html` và tăng số trong `<meta name="erd-version">`.
2. Chạy `python3 sync.py`.
3. Commit và đẩy lên `main`.

Thay đổi ở `main.js`, `updater.js` hoặc biểu tượng thì phải build và cài lại.

## Bộ cài Windows

Tải bản mới nhất: https://github.com/Gwensama/erd-studio/releases/latest/download/ERD-Studio-Setup.exe

GitHub Actions (`.github/workflows/release.yml`) build lại bộ cài khi mã trong app thay đổi trên `main`. Tên release lấy từ `version` trong `package.json`.
