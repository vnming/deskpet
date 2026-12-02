# DeskPet

Desktop pet cho Windows 10/11: nhân vật từ ảnh của bạn đứng trên màn hình, luôn nổi trên cùng, chuột xuyên qua vùng trong suốt.

Trạng thái: **Phase 0–2**

- Phase 0–1: cửa sổ trong suốt, click xuyên theo alpha, import ảnh, chỉnh kích thước, lật ảnh, lưu cấu hình, khay hệ thống, khởi động cùng Windows.
- Phase 2: máy trạng thái hành vi, đi lang thang trên taskbar, kéo thả, rơi xuống taskbar, menu chuột phải, ngủ khi người dùng rời máy.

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

Lần đầu chạy, app tạo nhân vật mặc định "Mèo Cam". Click vào icon ở khay hệ thống để mở Cài đặt; chuột phải để có menu nhanh (ẩn/hiện, đổi nhân vật, tạm dừng đi lại, khởi động cùng Windows, thoát).

Trên nhân vật:

- Click: nhân vật phản ứng (Phase 3 sẽ nói một câu).
- Kéo thả: thả giữa không trung thì nhân vật rơi xuống mặt taskbar.
- Chuột phải: đổi nhân vật, cỡ nhanh, tạm dừng đi lại, ẩn, mở cài đặt, thoát.

## Cấu trúc

```text
src/
  shared/      kiểu dữ liệu, hằng số, định nghĩa kênh IPC (ipc.ts) và API preload (api.ts)
  main/        main process
    index.ts             vòng đời app, single instance, nối các service
    behavior/PetBehavior.ts  máy trạng thái idle/walk/talk/drag/fall/sleep (thuần, có test)
    PetManager.ts        tạo/xoá cửa sổ cho từng nhân vật
    PetWindow.ts         một cửa sổ trong suốt vừa khít ảnh + vòng lặp hành vi
    IdleWatcher.ts       phát hiện người dùng rời máy (powerMonitor)
    menus.ts             menu chuột phải và menu khay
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
- **Hành vi chạy ở main**: FSM thuần nhận thời gian và "thế giới" (sàn, biên trái/phải) làm tham số. Vòng lặp tự điều nhịp: 60 khung/giây khi rơi/kéo, 30 khung/giây khi đi, khi đứng yên chỉ hẹn giờ tới lần quyết định kế tiếp, khi ngủ không có timer. Renderer chỉ hiển thị hiệu ứng CSS theo trạng thái (dùng `steps()` để ít khung hình).
- **Lưu vị trí**: ghi file khi nhân vật tiếp đất sau khi rơi và khi thoát app, không ghi liên tục lúc đi lang thang.
- **Click xuyên**: cửa sổ mặc định `setIgnoreMouseEvents(true, { forward: true })`. Renderer dựng mặt nạ alpha một lần khi ảnh tải xong (tối đa 512 px mỗi cạnh) rồi chỉ báo main khi trạng thái "chuột trên pixel đặc" thay đổi.
- **Cấu hình** nằm ở `%APPDATA%/deskpet/config.json`. Dữ liệu hỏng không làm app crash: trường sai về mặc định, nhân vật hỏng bị loại. File từ version mới hơn được mở chỉ đọc, không bị ghi đè.
- **Khởi động cùng Windows** chỉ đăng ký thật ở bản đã đóng gói. Bản dev chỉ lưu lựa chọn, vì nếu đăng ký thì Windows sẽ chạy `electron.exe` trần.
- **`npm test`** chạy Vitest qua `scripts/vitest.mjs` để chuẩn hoá ký tự ổ đĩa (VS Code hay mở terminal ở `c:\…` chữ thường, khiến Vitest nạp module hai lần và báo "failed to find the current suite").
- Không gửi dữ liệu ra mạng, không telemetry.
