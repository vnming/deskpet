# DeskPet

Desktop pet cho Windows 10/11: nhân vật từ ảnh của bạn đứng trên màn hình, luôn nổi trên cùng, chuột xuyên qua vùng trong suốt.

Trạng thái: **Phase 0 + Phase 1** (cửa sổ trong suốt, click xuyên theo alpha, import ảnh, chỉnh kích thước, lật ảnh, lưu cấu hình, khay hệ thống, khởi động cùng Windows).

## Chạy

Yêu cầu: Node.js ≥ 22.12.

```bash
npm install
npm run dev          # chạy app ở chế độ dev (HMR cho renderer)
npm test             # unit test (Vitest)
npm run typecheck    # kiểm tra kiểu cho main/preload và renderer
npm run build        # build ra thư mục out/
npm run gen:assets   # sinh lại ảnh mặc định và icon khay trong resources/
```

Lần đầu chạy, app tạo nhân vật mặc định "Mèo Cam". Click vào icon ở khay hệ thống để mở Cài đặt; chuột phải để có menu nhanh (ẩn/hiện, đổi nhân vật, khởi động cùng Windows, thoát).

## Cấu trúc

```
src/
  shared/      kiểu dữ liệu, hằng số, định nghĩa kênh IPC (ipc.ts) và API preload (api.ts)
  main/        main process
    index.ts             vòng đời app, single instance, nối các service
    PetManager.ts        tạo/xoá cửa sổ cho từng nhân vật
    PetWindow.ts         một cửa sổ trong suốt vừa khít ảnh
    petLayout.ts         tính bounds theo "điểm chân" (hàm thuần, có test)
    ConfigStore.ts       cấu hình + schema/migrate trong config/ (có test)
    CharacterImporter.ts import ảnh vào userData/characters/<id>/
    assetProtocol.ts     deskpet-asset:// phục vụ ảnh cho renderer
    ScreenService.ts     bọc module screen
    TrayService.ts, AutoStart.ts, SettingsWindow.ts, ipcHandlers.ts, security.ts
  preload/     pet.ts và settings.ts: mỗi cửa sổ một API tối thiểu
  renderer/
    pet/       vanilla TS: hiển thị ảnh, hit-test alpha
    settings/  React: quản lý nhân vật và cài đặt chung
tests/         Vitest
resources/     ảnh mặc định, icon khay
```

## Ghi chú kỹ thuật

- **Vị trí nhân vật** lưu bằng "điểm chân" (điểm neo, mặc định giữa cạnh dưới ảnh) theo DIP. Đổi cỡ hoặc lật ảnh thì chân đứng yên. Mọi toạ độ được làm tròn trước khi gọi `setBounds`.
- **Click xuyên**: cửa sổ mặc định `setIgnoreMouseEvents(true, { forward: true })`. Renderer dựng mặt nạ alpha một lần khi ảnh tải xong (tối đa 512 px mỗi cạnh) rồi chỉ báo main khi trạng thái "chuột trên pixel đặc" thay đổi.
- **Cấu hình** nằm ở `%APPDATA%/deskpet/config.json`. Dữ liệu hỏng không làm app crash: trường sai về mặc định, nhân vật hỏng bị loại. File từ version mới hơn được mở chỉ đọc, không bị ghi đè.
- **Khởi động cùng Windows** chỉ đăng ký thật ở bản đã đóng gói. Bản dev chỉ lưu lựa chọn, vì nếu đăng ký thì Windows sẽ chạy `electron.exe` trần.
- **`npm test`** chạy Vitest qua `scripts/vitest.mjs` để chuẩn hoá ký tự ổ đĩa (VS Code hay mở terminal ở `c:\…` chữ thường, khiến Vitest nạp module hai lần và báo "failed to find the current suite").
- Không gửi dữ liệu ra mạng, không telemetry.
