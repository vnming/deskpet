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
