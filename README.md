# DeskPet

Desktop pet cho Windows 10/11: nhân vật từ ảnh của bạn đứng trên màn hình, luôn nổi trên cùng, chuột xuyên qua vùng trong suốt.

Trạng thái: **Phase 0–6** (hoàn tất)

- Phase 0–1: cửa sổ trong suốt, click xuyên theo alpha, import ảnh, chỉnh kích thước, lật ảnh, lưu cấu hình, khay hệ thống, khởi động cùng Windows.
- Phase 2: máy trạng thái hành vi, đi lang thang trên taskbar, kéo thả, rơi xuống taskbar, menu chuột phải, ngủ khi người dùng rời máy.
- Phase 3: bong bóng thoại (gõ chữ, tự né mép màn hình), soạn lời thoại theo nhóm, nhắc việc (một lần/hằng ngày/hằng tuần, hoãn), pomodoro, thông báo Windows, Không làm phiền.
- Phase 4: nhiều nhân vật cùng lúc (tối đa 5), nhiều màn hình và DPI khác nhau, tự ẩn nhân vật trên màn hình đang có ứng dụng toàn màn hình.
- Phase 5: đứng/đi trên mép trên cửa sổ khác (có công tắc, mặc định bật), ảnh GIF động và sprite sheet.
- Sau Phase 5: giao diện Cài đặt theme chibi (sáng/tối, 5 màu chủ đạo), tự nhảy lên cửa sổ gần đó, đi sang màn hình kề bên, bỏ nền ảnh/GIF ngay trong app, nhắc việc hằng giờ và mỗi N phút.
- Phase 6: bộ cài NSIS (electron-builder), icon ứng dụng.

## Cài đặt (người dùng)

Yêu cầu: Windows 10 hoặc 11, bản 64-bit. Không cần cài Node.js, không cần quyền quản trị.

### Cài mới

1. Lấy file `DeskPet-Setup-v<phiên bản>.exe` (vd. `DeskPet-Setup-v0.3.exe`).
2. Mở file. Bộ cài chưa được ký số nên Windows SmartScreen có thể báo "Windows đã bảo vệ PC của bạn": bấm **Thông tin thêm** → **Vẫn chạy**.
3. Nếu bộ cài hỏi cài cho ai, giữ lựa chọn chỉ cho tài khoản hiện tại.
4. Chọn thư mục cài (mặc định `%LOCALAPPDATA%\Programs\DeskPet`) rồi bấm cài.
5. Ở bước cuối, để DeskPet chạy ngay. Bộ cài cũng tạo lối tắt ở Desktop và Start Menu.

Lần đầu chạy, app tạo nhân vật mặc định "Mèo Cam". DeskPet nằm ở khay hệ thống (góc phải taskbar, có thể bị gom trong mũi tên `^`): click vào icon để mở Cài đặt.

### Cập nhật lên bản mới

1. Thoát DeskPet: chuột phải vào icon khay → **Thoát**.
2. Chạy bộ cài của bản mới và cài đè, không cần gỡ bản cũ.
3. Kiểm tra phiên bản: rê chuột vào icon khay (vd. "DeskPet v0.3"), hoặc xem Cài đặt → Giới thiệu.

Nhân vật, lịch nhắc và cài đặt được giữ nguyên. Nếu bộ cài báo không đóng được DeskPet, thoát app bằng tay rồi bấm **Thử lại**.

### Gỡ cài đặt

Dùng nút **Gỡ cài đặt** trong Cài đặt → Giới thiệu, hoặc gỡ từ Windows (Settings → Apps → Installed apps → DeskPet). Cả hai cách đều có bước chọn dữ liệu muốn xoá: nhân vật đã import, lịch nhắc việc, cài đặt, bộ nhớ đệm. Mặc định không chọn gì, dữ liệu được giữ lại nên cài lại không mất gì; chọn cả 4 mục thì thư mục dữ liệu bị xoá sạch. Gỡ cài đặt cũng xoá mục "Khởi động cùng Windows" nếu đang bật.

### Dữ liệu và quyền riêng tư

Dữ liệu (cấu hình, ảnh nhân vật đã import, lịch nhắc) nằm ở `%APPDATA%\deskpet`. Muốn sao lưu hoặc chuyển sang máy khác: thoát DeskPet rồi chép cả thư mục này.

DeskPet không dùng mạng: không telemetry, không tự cập nhật, font và icon đều đóng gói sẵn.

## Sử dụng

Chuột phải vào icon ở khay hệ thống để có menu nhanh (ẩn/hiện, đổi nhân vật, tạm dừng đi lại, khởi động cùng Windows, thoát).

Trên nhân vật:

- Click: nhân vật nói một câu trong nhóm "Khi được click". Click vào bong bóng để đóng sớm.
- Kéo thả: nhân vật kêu (nhóm "Khi bị kéo"); thả giữa không trung thì rơi xuống mặt taskbar.
- Chuột phải: đổi nhân vật, cỡ nhanh, bay lên, nhào lộn, chạy liên tục, tạm dừng đi lại, pomodoro, Không làm phiền, ẩn, mở cài đặt, thoát.

Nhắc việc: đến giờ nhân vật dừng lại, hiện bong bóng có nút **Xong** / **Hoãn 5 phút**, phát tiếng chuông (tuỳ chọn) và hiện thông báo Windows (tuỳ chọn). Lịch và trạng thái hoãn được lưu nên còn nguyên sau khi tắt máy. Lời nhắc một lần bị lỡ (máy tắt) vẫn được nhắc kèm chữ "(Trễ)"; lời nhắc lặp lại lỡ quá 10 phút thì bỏ qua lần đó.

## Chạy từ mã nguồn

Yêu cầu: Node.js ≥ 22.12.

```bash
npm install
npm run dev          # chạy app ở chế độ dev (HMR cho renderer)
npm test             # unit test (Vitest)
npm run typecheck    # kiểm tra kiểu cho main/preload và renderer
npm run build        # build ra thư mục out/
npm run gen:assets   # sinh lại ảnh mặc định, icon khay, icon ứng dụng (build/icon.ico) và tiếng chuông
npm run shots        # chụp ảnh từng trang Cài đặt ở hai chế độ sáng/tối (cần npm run build trước)
```

## Build bộ cài mới

Làm trên Windows 64-bit, có Node.js ≥ 22.12 và Git. Chạy mọi lệnh ở thư mục gốc của dự án.

### 1. Chuẩn bị

```bash
npm ci               # cài đúng phiên bản thư viện theo package-lock.json
```

Lần build đầu cần mạng: electron-builder tải Electron và NSIS về bộ nhớ đệm.

### 2. Kiểm tra mã

```bash
npm run typecheck
npm test
```

Cả hai phải qua trước khi đóng gói. `npm run dist` không tự chạy hai bước này.

### 3. Đặt số phiên bản

```bash
npm version 0.4.0 --no-git-tag-version
```

Thay `0.4.0` bằng số mới. Lệnh sửa `package.json` và `package-lock.json`. Nhãn hiển thị bỏ số 0 thừa ở cuối:

| `version` | Nhãn |
|---|---|
| `0.4.0` | `v0.4` |
| `1.2.0` | `v1.2` |
| `2.0.0` | `v2` |
| `1.2.3` | `v1.2.3` |

Nhãn này xuất hiện ở tên bộ cài, tiêu đề cửa sổ Cài đặt, chú thích icon khay và tab Giới thiệu. Không cần sửa chỗ nào khác.

### 4. Đóng gói

```bash
npm run dist
```

Kết quả: `dist/DeskPet-Setup-v<phiên bản>.exe`. Đây là file duy nhất cần gửi cho người dùng. `dist/win-unpacked/`, `*.blockmap`, `latest.yml` và `builder-debug.yml` không cần phát hành. Bộ cài của các phiên bản trước vẫn nằm trong `dist/`, nhớ chọn đúng file.

Muốn thử nhanh mà không tạo bộ cài:

```bash
npm run dist:dir     # bản chạy được không cần cài: dist/win-unpacked/DeskPet.exe
```

Nếu build báo không ghi được file trong `dist/win-unpacked`, thoát DeskPet đang chạy từ thư mục đó rồi chạy lại.

### 5. Kiểm tra bộ cài

Thoát DeskPet đang chạy, cài đè bản vừa build, rồi xác nhận:

- Icon khay, tiêu đề cửa sổ Cài đặt và tab Giới thiệu hiện đúng nhãn phiên bản mới.
- Nhân vật, lịch nhắc và cài đặt cũ còn nguyên.
- Nhân vật hiện trên màn hình, kéo thả được, và tính năng mới của bản này hoạt động.
- Nếu bản này sửa trình gỡ: gỡ thử và kiểm tra trang chọn dữ liệu (chỉ nên làm trên máy hoặc tài khoản thử, vì dữ liệu đã chọn bị xoá thật).

### 6. Ghi lại phiên bản

```bash
git add package.json package-lock.json
git commit -m "chore: release 0.4.0"
git tag v0.4.0
```

### Cấu hình đóng gói

Cấu hình ở `electron-builder.yml` (bộ cài tiếng Việt, cài cho người dùng hiện tại, cho đổi thư mục cài); `scripts/dist.mjs` đặt tên file theo nhãn phiên bản. Lưu ý khi sửa:

- `koffi` là module native: được để ngoài asar (`asarUnpack`) và dùng bản dựng sẵn cho win32-x64 (`npmRebuild: false`).
- `dependencies` chỉ còn thứ main cần lúc chạy (`image-size`, `koffi`, `zod`); React, font, icon và electron-store đã được bundle nên nằm ở `devDependencies`.
- `appId` = `com.deskpet.app` phải trùng `app.setAppUserModelId` để thông báo Windows hiện đúng tên/icon.
- `build/installer.nsh` thêm trang "Dữ liệu của DeskPet" vào trình gỡ (lưu UTF-8 có BOM) và xoá mục khởi động cùng Windows. Phần dữ liệu chọn lẻ được xoá bằng `DeskPet.exe --deskpet-cleanup=<danh sách>` trước khi xoá file chương trình; mở từ trong app thì trình gỡ nhận `--from-app` và bỏ qua trang này.

## Cấu trúc

```text
src/
  shared/      kiểu dữ liệu, hằng số, định nghĩa kênh IPC (ipc.ts) và API preload (api.ts)
  main/        main process
    index.ts             vòng đời app, single instance, nối các service
    behavior/PetBehavior.ts  máy trạng thái idle/walk/talk/drag/fall/sleep (thuần, có test)
    PetManager.ts        tạo/xoá cửa sổ cho từng nhân vật, Không làm phiền, chào buổi sáng
    PetWindow.ts         cửa sổ trong suốt vừa khít ảnh (+ bong bóng) + vòng lặp hành vi + lời thoại
    ReminderService.ts   bộ hẹn giờ nhắc việc và pomodoro (logic lịch ở shared/schedule.ts, shared/pomodoro.ts)
    notify.ts            thông báo Windows
    IdleWatcher.ts       phát hiện người dùng rời máy (powerMonitor)
    menus.ts             menu chuột phải và menu khay
    fullscreen.ts        phát hiện ứng dụng toàn màn hình (quy tắc thuần + bộ theo dõi)
    native/win32.ts      gọi Win32 API qua koffi (tách riêng, lỗi thì chỉ tắt tính năng native)
    ledges.ts            tính "gờ" mép trên cửa sổ, trừ phần bị cửa sổ khác che (thuần, có test)
    LedgeService.ts      theo dõi cửa sổ (EnumWindows) khi bật tính năng đứng trên cửa sổ
    petLayout.ts         tính bounds theo "điểm chân" (hàm thuần, có test)
    ConfigStore.ts       cấu hình + schema/migrate trong config/ (có test)
    CharacterImporter.ts import ảnh vào userData/characters/<id>/
    assetProtocol.ts     deskpet-asset:// phục vụ ảnh cho renderer
    ScreenService.ts     bọc module screen
    TrayService.ts, AutoStart.ts, SettingsWindow.ts, ipcHandlers.ts, security.ts
  preload/     pet.ts và settings.ts: mỗi cửa sổ một API tối thiểu
  renderer/
    pet/       vanilla TS: ảnh, bong bóng thoại (bubble.ts), hit-test alpha
    settings/  React: 4 trang Nhân vật / Lời thoại / Nhắc việc / Cài đặt chung
    public/    tiếng chuông nhắc việc (WAV tự tổng hợp)
tests/         Vitest
resources/     ảnh mặc định, icon khay
```

## Ghi chú kỹ thuật

- **Vị trí nhân vật** lưu bằng "điểm chân" (điểm neo, mặc định giữa cạnh dưới ảnh) theo DIP. Đổi cỡ hoặc lật ảnh thì chân đứng yên. Mọi toạ độ được làm tròn trước khi gọi `setBounds`.
- **Hành vi chạy ở main**: FSM thuần nhận thời gian và "thế giới" (sàn, biên trái/phải) làm tham số. Vòng lặp tự điều nhịp: 60 khung/giây khi rơi/kéo, 30 khung/giây khi đi, khi đứng yên chỉ hẹn giờ tới lần quyết định kế tiếp, khi ngủ không có timer. Renderer chỉ hiển thị hiệu ứng CSS theo trạng thái (dùng `steps()` để ít khung hình).
- **Bong bóng thoại**: renderer đo bong bóng rồi báo main; main nới cửa sổ đối xứng quanh tâm ảnh (`placeBubble`) và dịch bong bóng vào trong khi nhân vật sát mép. Ảnh luôn được CSS canh giữa và bám đáy, nên không bị giật khi cửa sổ đổi cỡ. Hiệu ứng gõ chữ tách theo grapheme (`Intl.Segmenter`) để dấu tiếng Việt dạng tổ hợp không bị rơi lẻ.
- **Nhiều nhân vật**: cấu hình lưu `shownCharacterIds` (thứ tự hiện). Nhân vật đầu tiên là nhân vật chính: nhận nhắc việc và chào buổi sáng; nếu nó đang bị ẩn tạm thì nhân vật kế tiếp nhận thay. Cấu hình v1 (một nhân vật `activeCharacterId`) được migrate lên v2 tự động; trước khi migrate, file cũ được sao lưu thành `config.backup-v1.json`.
- **Nhiều màn hình / DPI**: mọi toạ độ là DIP của Electron. Khi thả nhân vật, màn hình đích là màn hình chứa con trỏ (không phải điểm chân), nên thả sát ranh giới không bị trượt sang màn hình bên cạnh. Khi cửa sổ sang màn hình khác, bounds được đặt lại lần hai để kích thước đúng theo DPI mới.
- **Ứng dụng toàn màn hình**: mỗi 1,5 giây kiểm tra cửa sổ đang ở trên cùng (`GetForegroundWindow`) có phủ kín màn hình của nó không (bỏ qua desktop, taskbar, cửa sổ phóng to và cửa sổ của chính app). Nhân vật trên màn hình đó được làm trong suốt và cho chuột xuyên hẳn; không dùng `hide()` vì sau khi `show()` lại, Windows nuốt cú nhấn chuột đầu tiên của cửa sổ không nhận focus.
- **Đứng trên cửa sổ khác** (Cài đặt chung → Hành vi, mặc định bật; Settings hiện trạng thái trực tiếp: có bao nhiêu cửa sổ đứng được và vì sao không). Nhân vật cần chỗ trống phía trên mép cửa sổ: cho phép lòi tối đa 45% chiều cao ra ngoài đỉnh màn hình (`HEADROOM_CLIP`), nên với nhân vật cao 192 px thì mép cửa sổ phải cách đỉnh màn hình ≥ 106 px. Cửa sổ phóng to có mép trên sát đỉnh màn hình nên không đứng được; cần thu nhỏ cửa sổ (bỏ phóng to) hoặc giảm cỡ nhân vật. Nhân vật cũng **tự nhảy lên** gờ cửa sổ gần đó (Cài đặt chung → "Tự nhảy lên cửa sổ gần đó", mặc định bật): khi rảnh và đang đi lang thang, với xác suất 40% mỗi lần quyết định, nó chọn gờ thấp/gần nhất ở phía trên trong tầm (cao tối đa 640 DIP, ngang tối đa 420 DIP), nhảy theo quỹ đạo parabol dùng cùng gia tốc trọng trường với lúc rơi, bay quá gờ 36 DIP rồi rơi xuống đáp đúng gờ (trạng thái `jump` của FSM). Cửa sổ bị cửa sổ khác che hết thì không còn gờ, nhân vật đứng trên đó sẽ rơi. liệt kê cửa sổ theo z-order bằng `EnumWindows`, lấy khung nhìn thấy bằng `DWMWA_EXTENDED_FRAME_BOUNDS`, bỏ cửa sổ ẩn (cloaked), cửa sổ công cụ và cửa sổ của chính app. Mép trên mỗi cửa sổ trừ đi phần bị cửa sổ phía trên che thành các "gờ". FSM coi gờ là bề mặt: thả nhân vật lên thì đáp xuống gờ, kéo cửa sổ thì nhân vật đi theo, đóng/thu nhỏ cửa sổ thì nhân vật rơi, đi tới cuối gờ thì thỉnh thoảng nhảy xuống. Kiểm tra mỗi 120 ms khi có nhân vật đứng trên gờ, 700 ms khi không.
- **Bỏ nền**: nút "Bỏ nền" trong trang Nhân vật cắt nền ngay trong app, không cần mạng (`src/shared/removeBackground.ts`). Màu nền tự đoán từ viền ảnh (tối đa 3 màu) hoặc chọn bằng ống hút; so màu theo CIELAB (ΔE); loang từ mép, đi theo độ chuyển màu để ăn nền gradient/dither (hoặc xoá mọi điểm cùng màu). Mép được tách màu như công cụ keying: điểm mép coi là pha giữa màu nền và màu nhân vật bên trong, từ đó tính độ đục và khôi phục màu thật, nên không còn quầng màu nền. Có thu viền 0–3 px và dọn đốm lấm tấm. Ảnh chụp có nền phức tạp thì nên cắt bằng công cụ khác. Kết quả lưu thành PNG mới, ảnh gốc được giữ để "Khôi phục ảnh gốc". GIF động: tách từng khung (ImageDecoder), bỏ nền từng khung rồi ghép lại thành APNG (PNG động, giữ viền mịn).
- **Hoạt ảnh**: GIF hiển thị bằng `<img>` nên tự chạy. Sprite sheet (lưới khung hình trong một ảnh PNG/WebP): kích thước nhân vật tính theo một khung; đổi khung bằng `transform` trên `<img>` (không dùng `background-image`, vốn làm Chromium vẽ lại ảnh mỗi lần cửa sổ di chuyển); chạy chậm lại khi đứng yên, dừng khi ngủ. Mặt nạ hit-test là hợp của mọi khung hình.
- **Lưu vị trí**: ghi file khi nhân vật tiếp đất sau khi rơi và khi thoát app, không ghi liên tục lúc đi lang thang.
- **Click xuyên**: cửa sổ mặc định `setIgnoreMouseEvents(true, { forward: true })`. Renderer dựng mặt nạ alpha một lần khi ảnh tải xong (tối đa 512 px mỗi cạnh) rồi chỉ báo main khi trạng thái "chuột trên pixel đặc" thay đổi.
- **Cấu hình** nằm ở `%APPDATA%/deskpet/config.json`. Dữ liệu hỏng không làm app crash: trường sai về mặc định, nhân vật hỏng bị loại. File từ version mới hơn được mở chỉ đọc, không bị ghi đè.
- **Khởi động cùng Windows** chỉ đăng ký thật ở bản đã đóng gói. Bản dev chỉ lưu lựa chọn, vì nếu đăng ký thì Windows sẽ chạy `electron.exe` trần.
- **`npm test`** chạy Vitest qua `scripts/vitest.mjs` để chuẩn hoá ký tự ổ đĩa (VS Code hay mở terminal ở `c:\…` chữ thường, khiến Vitest nạp module hai lần và báo "failed to find the current suite").
- Không gửi dữ liệu ra mạng, không telemetry.
