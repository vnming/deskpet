// Hằng số dùng chung giữa main và renderer.

/** Tỉ lệ kích thước nhân vật tối thiểu/tối đa (10%–300%). */
export const SCALE_MIN = 0.1
export const SCALE_MAX = 3

/** Scheme để renderer tải ảnh nhân vật từ thư mục userData. */
export const ASSET_SCHEME = 'deskpet-asset'
/** Host của URL ảnh nhân vật: deskpet-asset://characters/<id>/<file> */
export const ASSET_HOST_CHARACTERS = 'characters'

/** Định dạng ảnh cho phép import. */
export const IMPORT_EXTENSIONS = ['png', 'webp', 'gif'] as const

/** Giới hạn an toàn khi import. */
export const IMPORT_MAX_BYTES = 20 * 1024 * 1024
export const IMPORT_MAX_DIMENSION = 4096

/** Pixel có alpha lớn hơn ngưỡng này được coi là "chạm vào nhân vật". */
export const HIT_ALPHA_THRESHOLD = 0

/** Giới hạn tốc độ đi (DIP/giây). */
export const WALK_SPEED_MIN = 20
export const WALK_SPEED_MAX = 240

/** Lựa chọn "ngủ khi rảnh" (phút). 0 = tắt. */
export const SLEEP_AFTER_OPTIONS = [0, 1, 3, 5, 10, 15, 30, 60] as const

export function clampScale(scale: number): number {
  if (!Number.isFinite(scale)) return 1
  return Math.min(SCALE_MAX, Math.max(SCALE_MIN, scale))
}

export function characterAssetUrl(characterId: string, imageFile: string): string {
  return `${ASSET_SCHEME}://${ASSET_HOST_CHARACTERS}/${encodeURIComponent(characterId)}/${encodeURIComponent(imageFile)}`
}

// ---------- Lời thoại & bong bóng ----------

/** Font có đủ dấu tiếng Việt, có sẵn trên Windows 10/11. */
export const BUBBLE_FONTS = [
  'Segoe UI',
  'Arial',
  'Tahoma',
  'Verdana',
  'Times New Roman',
  'Comic Sans MS',
  'Consolas'
] as const

export const BUBBLE_FONT_SIZE_MIN = 11
export const BUBBLE_FONT_SIZE_MAX = 28
export const BUBBLE_DURATION_MIN = 2
export const BUBBLE_DURATION_MAX = 30
export const TYPING_SPEED_MAX = 80

/** Lựa chọn "tự nói chuyện" (phút). 0 = tắt. */
export const CHAT_INTERVAL_OPTIONS = [0, 2, 5, 10, 15, 30, 60] as const

/** Số dòng/độ dài tối đa của một nhóm lời thoại. */
export const DIALOGUE_MAX_LINES = 50
export const DIALOGUE_MAX_LENGTH = 200

/** Giới hạn khoảng lặp "mỗi N phút". */
export const REMINDER_INTERVAL_MIN = 1
export const REMINDER_INTERVAL_MAX = 1440

/** Hoãn nhắc việc bao nhiêu phút khi bấm "Hoãn". */
export const SNOOZE_MINUTES = 5

/** Lựa chọn Không làm phiền trong menu (phút). */
export const DND_OPTIONS_MINUTES = [30, 60, 120] as const
/** Giá trị doNotDisturbUntil cho "tới khi tắt". */
export const DND_FOREVER = 8_640_000_000_000_000

export const DIALOGUE_GROUP_LABELS = {
  idle: 'Khi rảnh (ngẫu nhiên)',
  click: 'Khi được click',
  drag: 'Khi bị kéo',
  morning: 'Chào buổi sáng'
} as const

/** Số nhân vật tối đa hiện cùng lúc. */
export const MAX_SHOWN_CHARACTERS = 5

// ---------- Giao diện cửa sổ Cài đặt ----------

export const THEME_MODES = ['system', 'light', 'dark'] as const
export const THEME_ACCENTS = ['pink', 'lavender', 'sky', 'mint', 'peach'] as const

/** Màu nền cửa sổ Cài đặt (trùng --bg trong theme/tokens.css, có test kiểm tra) để không chớp trắng khi mở. */
export const THEME_WINDOW_BACKGROUND = { light: '#fff1f5', dark: '#251b38' } as const
