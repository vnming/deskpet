// Tiện ích sprite sheet dùng chung cho main (bố cục) và renderer (hiển thị, xem trước).
import type { SpriteSheet } from './types'

export interface FrameSource {
  naturalWidth: number
  naturalHeight: number
  sheet?: SpriteSheet | null
}

/** Kích thước một khung hình ở tỉ lệ 100% (sprite sheet: một ô của lưới; ảnh thường/GIF: cả ảnh). */
export function frameSize(source: FrameSource): { width: number; height: number } {
  const sheet = source.sheet
  if (!sheet) return { width: source.naturalWidth, height: source.naturalHeight }
  return { width: source.naturalWidth / sheet.columns, height: source.naturalHeight / sheet.rows }
}

/** CSS background-size để một ô của lưới vừa khít phần tử hiển thị. */
export function sheetBackgroundSize(sheet: SpriteSheet | null): string {
  return sheet ? `${sheet.columns * 100}% ${sheet.rows * 100}%` : '100% 100%'
}

/** CSS background-position cho khung hình thứ `index` (đánh số trái sang phải, trên xuống dưới). */
export function sheetBackgroundPosition(sheet: SpriteSheet | null, index: number): string {
  if (!sheet) return '0% 0%'
  const col = index % sheet.columns
  const row = Math.floor(index / sheet.columns)
  const x = sheet.columns > 1 ? (col / (sheet.columns - 1)) * 100 : 0
  const y = sheet.rows > 1 ? (row / (sheet.rows - 1)) * 100 : 0
  return `${x}% ${y}%`
}

/**
 * CSS transform cho <img> chứa cả tấm sheet (rộng columns×100%, cao rows×100% khung hiển thị)
 * để khung hình thứ `index` nằm đúng vào khung. Phần trăm của translate tính theo kích thước chính ảnh.
 */
export function sheetFrameTransform(sheet: SpriteSheet, index: number): string {
  const col = index % sheet.columns
  const row = Math.floor(index / sheet.columns)
  return `translate(${(-col / sheet.columns) * 100}%, ${(-row / sheet.rows) * 100}%)`
}

/** Tốc độ hoạt ảnh thực tế theo trạng thái: đứng yên/nói chậm lại để tiết kiệm CPU, chuyển động thì đủ tốc độ. */
export function sheetFpsFor(fps: number, state: 'idle' | 'walk' | 'talk' | 'drag' | 'fall' | 'sleep' | 'jump'): number {
  if (state === 'sleep') return 0
  if (state === 'idle') return Math.max(1, Math.min(4, fps / 2))
  return fps
}

/** Đoán cấu hình sprite sheet từ kích thước ảnh: dải ngang các khung vuông là dạng phổ biến nhất. */
export function guessSheet(width: number, height: number): SpriteSheet {
  const columns = width > height ? Math.max(1, Math.round(width / height)) : 1
  const rows = height > width ? Math.max(1, Math.round(height / width)) : 1
  return { columns, rows, frameCount: columns * rows, fps: 8 }
}

/** Ảnh gốc lúc import là GIF động (kể cả khi đang dùng bản APNG đã bỏ nền). */
export function isAnimatedSource(character: { imageFile: string; originalImageFile: string | null }): boolean {
  return (character.originalImageFile ?? character.imageFile).toLowerCase().endsWith('.gif')
}
