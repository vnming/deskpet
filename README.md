# DeskPet

Desktop pet cho Windows 10/11: nhân vật từ ảnh của bạn đứng trên màn hình.

## Yêu cầu

- Windows 10 hoặc 11, bản 64-bit.
- [Git](https://git-scm.com/download/win).
- [Node.js](https://nodejs.org) 22.12 trở lên.

## Chạy từ mã nguồn

1. Lấy mã nguồn:

   ```bash
   git clone https://github.com/vnming/deskpet.git
   cd deskpet
   ```

2. Cài thư viện:

   ```bash
   npm ci
   ```

3. Tải Electron (bước `npm ci` không tự tải; bỏ qua bước này thì `npm run dev` báo lỗi `Electron uninstall`):

   ```bash
   npx install-electron
   ```

4. Chạy app:

   ```bash
   npm run dev
   ```

Nhân vật hiện trên màn hình và DeskPet nằm ở khay hệ thống (góc phải taskbar, có thể bị gom trong mũi tên `^`). Click vào icon để mở Cài đặt; chuột phải vào icon → **Thoát** để tắt.

Nếu máy đang chạy một bản DeskPet khác (vd. bản đã cài), thoát bản đó trước: app chỉ cho chạy một bản cùng lúc.

Cần mạng ở các bước 1–3. App khi chạy không dùng mạng.

## Build bộ cài

1. Làm xong bước 1–3 ở trên.

2. Đóng gói:

   ```bash
   npm run dist
   ```

   Kết quả: `dist/DeskPet-Setup-v<phiên bản>.exe`. Lần build đầu cần mạng để tải công cụ đóng gói.

3. Chạy file `.exe` đó để cài. Bộ cài chưa được ký số nên Windows SmartScreen có thể báo "Windows đã bảo vệ PC của bạn": bấm **Thông tin thêm** → **Vẫn chạy**.

Muốn đổi số phiên bản trước khi đóng gói:

```bash
npm version 0.4.0 --no-git-tag-version
```

## Kiểm tra mã

```bash
npm test
npm run typecheck
```
