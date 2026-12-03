// Mặt nạ alpha của ảnh nhân vật, dùng để hit-test chuột.
// Đọc pixel MỘT lần khi ảnh tải xong rồi cache lại, không đọc pixel mỗi frame.
import { HIT_ALPHA_THRESHOLD } from '../../shared/constants'
import type { SpriteSheet } from '../../shared/types'

/** Giới hạn độ phân giải mặt nạ để tiết kiệm bộ nhớ với ảnh lớn. */
const MAX_MASK_SIZE = 512

export interface AlphaMask {
  width: number
  height: number
  /** 1 byte/pixel: giá trị alpha 0..255. */
  alpha: Uint8Array
}

/**
 * Dựng mặt nạ alpha. Với sprite sheet, mặt nạ là HỢP của mọi khung hình (vẽ chồng lên nhau),
 * để click vào bất cứ chỗ nào nhân vật từng xuất hiện trong hoạt ảnh đều trúng.
 */
export function buildAlphaMask(img: HTMLImageElement, sheet: SpriteSheet | null = null): AlphaMask | null {
  const { naturalWidth, naturalHeight } = img
  if (!naturalWidth || !naturalHeight) return null
  const frameW = sheet ? naturalWidth / sheet.columns : naturalWidth
  const frameH = sheet ? naturalHeight / sheet.rows : naturalHeight

  const ratio = Math.min(1, MAX_MASK_SIZE / Math.max(frameW, frameH))
  const width = Math.max(1, Math.round(frameW * ratio))
  const height = Math.max(1, Math.round(frameH * ratio))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  if (sheet) {
    for (let i = 0; i < sheet.frameCount; i++) {
      const sx = (i % sheet.columns) * frameW
      const sy = Math.floor(i / sheet.columns) * frameH
      ctx.drawImage(img, sx, sy, frameW, frameH, 0, 0, width, height)
    }
  } else {
    ctx.drawImage(img, 0, 0, width, height)
  }

  let data: Uint8ClampedArray
  try {
    data = ctx.getImageData(0, 0, width, height).data
  } catch (err) {
    // Canvas bị "taint" (thiếu CORS): quay về hit-test theo hình chữ nhật.
    console.warn('[pet] Không đọc được pixel ảnh, dùng hit-test hình chữ nhật.', err)
    return null
  }

  const alpha = new Uint8Array(width * height)
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3] ?? 0
  return { width, height, alpha }
}

/**
 * Kiểm tra toạ độ chuẩn hoá (u, v trong 0..1, theo ảnh đang hiển thị) có trúng pixel đặc không.
 * `flipped`: ảnh đang lật ngang nên phải lật toạ độ trước khi tra mặt nạ.
 */
export function hitTest(mask: AlphaMask, u: number, v: number, flipped: boolean): boolean {
  if (u < 0 || u >= 1 || v < 0 || v >= 1) return false
  const x = Math.floor((flipped ? 1 - u : u) * mask.width)
  const y = Math.floor(v * mask.height)
  const value = mask.alpha[Math.min(mask.height - 1, y) * mask.width + Math.min(mask.width - 1, x)] ?? 0
  return value > HIT_ALPHA_THRESHOLD
}
