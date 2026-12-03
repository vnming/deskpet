# Theme của cửa sổ Settings ("chibi kẹo ngọt")

Mọi chỉnh sửa giao diện về sau chỉ cần đổi **token** hoặc **một component**. Không có màu, bo góc hay khoảng cách nào được hard-code trong component.

## Cấu trúc

```
src/renderer/settings/
  theme/
    tokens.css   toàn bộ design token (CSS variables), tách sáng/tối + preset màu chủ đạo
    base.css     nền chung: reset, font, nền chấm bi, thanh cuộn, focus ring, reduced-motion
    fonts.ts     Nunito đóng gói cục bộ (@fontsource, subset latin / latin-ext / vietnamese)
    theme.ts     applyTheme() + useTheme(): đặt data-theme / data-accent lên <html>
  components/ui/ Button, IconButton, Card, TextInput, TextArea, Select, Slider, Switch,
                 Tabs, Tag, Toast, EmptyState, Modal (+ ConfirmDialog), ChibiFace
  components/layout/  Page
  pages/PlaygroundPage.tsx  chỉ có ở bản dev: mọi component ở cả sáng/tối
```

Theme được chọn bằng hai thuộc tính trên phần tử gốc (hoặc bất kỳ vùng con nào):

```html
<html data-theme="light|dark" data-accent="pink|lavender|sky|mint|peach">
```

Cài đặt người dùng lưu trong ConfigStore: `settings.themeMode` (`system` | `light` | `dark`) và
`settings.themeAccent`. `system` theo `prefers-color-scheme` của Windows và tự cập nhật khi Windows đổi.

## Danh sách token

Token không phụ thuộc chế độ (khối `:root`):

| Nhóm | Token |
|---|---|
| Font | `--font-sans` |
| Cỡ chữ | `--text-xs` `--text-sm` `--text-md` `--text-lg` `--text-xl`, `--leading` |
| Khoảng cách | `--space-1` (4px) … `--space-6` (32px) |
| Bo góc | `--radius-card` (22px), `--radius-control` (14px), `--radius-small` (8px), `--radius-pill` |
| Nét vẽ | `--outline-width` (2px), `--focus-width` (3px) |
| Chuyển động | `--duration-fast` (150ms), `--duration-base` (200ms), `--ease` |
| Kích thước | `--control-height`, `--control-height-sm`, `--tap-target` |

Token màu, có ở cả `[data-theme='light']` và `[data-theme='dark']`:

| Vai trò | Token |
|---|---|
| Nền | `--bg`, `--bg-dot` (chấm bi), `--surface`, `--surface-2`, `--surface-3` |
| Viền | `--border` (mềm, trang trí), `--outline` (nét vẽ đậm của nút/ô nhập) |
| Bóng | `--shadow-ink` (bóng cứng kiểu sticker), `--shadow-soft` |
| Chữ | `--text`, `--text-muted` |
| Màu nhấn phụ | `--accent`, `--on-accent` |
| Trạng thái | `--success-bg/-text`, `--warning-bg/-text`, `--danger-bg/-text`, `--info-bg/-text` |
| Nguy hiểm (đặc) | `--danger`, `--on-danger` |

Token của màu chủ đạo (preset, mỗi preset có bản sáng và tối):

| Token | Dùng cho |
|---|---|
| `--primary` | nền nút chính, tab đang chọn, công tắc bật, rãnh thanh trượt, focus ring |
| `--on-primary` | chữ trên `--primary` |
| `--primary-soft` | nền nhạt: thẻ được chọn, tag, icon tròn |
| `--primary-ink` | chữ/icon màu chủ đạo đặt trên nền sáng (tiêu đề trang, liên kết) |

## Đổi màu chủ đạo bằng 1–2 biến

Mở `tokens.css`, tìm khối preset muốn đổi, ví dụ:

```css
[data-theme='light'][data-accent='pink'],
[data-theme='light'] :where([data-accent='pink']) {
  --primary: #d2336f;      /* màu chính */
  --primary-ink: #a81f55;  /* bản đậm hơn dùng cho chữ */
  ...
}
```

Đổi `--primary` (và `--primary-ink`/`--primary-soft` cho khớp). Rồi chạy `npm test`: test
`themeContrast` đọc đúng file này và báo cặp nào tụt dưới WCAG AA.

Đổi màu mặc định cho toàn app: sửa `themeAccent` trong `DEFAULT_SETTINGS` (`src/main/config/schema.ts`)
và tham số trong `applyTheme('system', 'pink')` ở `main.tsx`.

## Thêm preset màu mới

1. Thêm id vào `THEME_ACCENTS` (`src/shared/constants.ts`).
2. Thêm hai khối (sáng và tối) trong `tokens.css`, mỗi khối đủ 4 token `--primary*`, theo đúng mẫu selector kép ở trên
   (selector thứ hai, bọc trong `:where()`, cho phép ô mẫu màu `data-accent` hiển thị đúng màu).
3. Thêm nhãn trong `theme/labels.ts` (`ACCENT_LABELS`).
4. `npm test`: test tự phủ preset mới.

## Thêm theme mới (ngoài sáng/tối)

1. Thêm giá trị vào `THEME_MODES` / kiểu `ThemeMode`; thêm khối `[data-theme='tên']` với đủ token màu như khối sáng.
2. Cập nhật `resolveTheme()` trong `theme.ts`, danh sách lựa chọn trong `AppearancePage.tsx`,
   `THEME_WINDOW_BACKGROUND` và danh sách chế độ trong `tests/themeContrast.test.ts`.

## Quy tắc khi viết component/trang

- Chỉ dùng `var(--token)`; không viết mã màu, px khoảng cách hay bo góc rời rạc.
- Mỗi component một file CSS Module cạnh nó (`X.module.css`).
- Nút/ô nhập dùng viền nét vẽ `--outline`; thẻ dùng viền mềm `--border`. Nhấn nút = dịch xuống bằng đúng độ cao bóng.
- Cửa sổ tối thiểu 720×520: không để cuộn ngang; dùng grid `auto-fit` hoặc container query.
- Icon chỉ dùng `lucide-react`; icon trang trí đặt `aria-hidden`.
- Chuyển động tắt hẳn khi `prefers-reduced-motion` (đã xử lý một lần trong `base.css`).

## Kiểm tra

- `npm test` chạy `tests/themeContrast.test.ts`: mọi preset ở cả sáng/tối đạt chữ ≥ 4,5:1 và thành phần giao diện ≥ 3:1.
- Bản dev có tab **Playground** hiển thị mọi component ở cả hai chế độ.
- `npm run shots` (sau `npm run build`) chụp từng trang ở hai chế độ và hai cỡ cửa sổ, không dùng chuột/phím thật.
