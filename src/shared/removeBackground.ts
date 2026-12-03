// Cắt nền ảnh nhân vật, chạy hoàn toàn offline trên mảng RGBA (ImageData.data).
// Hợp với ảnh minh hoạ/sprite có nền một màu hoặc gần một màu: lấy màu nền từ viền ảnh,
// rồi loang từ mép vào (hoặc xoá mọi điểm cùng màu) trong một ngưỡng sai khác.

export interface Rgb {
  r: number
  g: number
  b: number
}

export interface RemoveBackgroundOptions {
  /** 0–100: độ sai khác màu còn được coi là nền. */
  tolerance: number
  /**
   * 'connected': chỉ xoá vùng nền nối liền với mép ảnh (giữ chi tiết cùng màu nằm bên trong nhân vật).
   * 'global': xoá mọi điểm gần màu nền, kể cả khoảng trống bị bao kín (giữa tay và thân, giữa các khung sprite).
   */
  mode: 'connected' | 'global'
  /** Làm mịn viền: điểm sát vùng đã xoá mà hơi giống màu nền thì mờ dần thay vì cắt cứng. */
  feather: boolean
}

export const DEFAULT_REMOVE_BACKGROUND: RemoveBackgroundOptions = { tolerance: 24, mode: 'connected', feather: true }

/** Điểm có alpha dưới ngưỡng này coi như đã trong suốt. */
const TRANSPARENT_ALPHA = 16
/** Khoảng cách RGB lớn nhất ứng với tolerance = 100. */
const MAX_DISTANCE = 160

function distance(data: Uint8ClampedArray, i: number, bg: Rgb): number {
  const dr = data[i]! - bg.r
  const dg = data[i + 1]! - bg.g
  const db = data[i + 2]! - bg.b
  return Math.sqrt(dr * dr + dg * dg + db * db)
}

function borderIndices(width: number, height: number): number[] {
  const out: number[] = []
  for (let x = 0; x < width; x++) {
    out.push(x)
    if (height > 1) out.push((height - 1) * width + x)
  }
  for (let y = 1; y < height - 1; y++) {
    out.push(y * width)
    if (width > 1) out.push(y * width + width - 1)
  }
  return out
}

/**
 * Màu nền ước lượng từ viền ảnh: nhóm màu chiếm nhiều nhất trong các điểm viền còn đục.
 * Trả về null nếu viền phần lớn đã trong suốt (ảnh đã bỏ nền sẵn).
 */
export function estimateBackground(data: Uint8ClampedArray, width: number, height: number): Rgb | null {
  const border = borderIndices(width, height)
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>()
  let opaque = 0
  for (const p of border) {
    const i = p * 4
    if (data[i + 3]! < TRANSPARENT_ALPHA) continue
    opaque++
    const r = data[i]!
    const g = data[i + 1]!
    const b = data[i + 2]!
    // Gom màu theo 16 mức mỗi kênh để nhiễu nén ảnh không chia nhỏ nhóm.
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const bucket = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 }
    bucket.count++
    bucket.r += r
    bucket.g += g
    bucket.b += b
    buckets.set(key, bucket)
  }
  if (opaque * 2 < border.length) return null
  let best: { count: number; r: number; g: number; b: number } | null = null
  for (const bucket of buckets.values()) if (!best || bucket.count > best.count) best = bucket
  if (!best) return null
  return {
    r: Math.round(best.r / best.count),
    g: Math.round(best.g / best.count),
    b: Math.round(best.b / best.count)
  }
}

/** Ảnh còn nền (viền phần lớn đục) không. Dùng để gợi ý nút "Bỏ nền". */
export function hasBackground(data: Uint8ClampedArray, width: number, height: number): boolean {
  return estimateBackground(data, width, height) !== null
}

/**
 * Bỏ nền tại chỗ trên `data` (RGBA). Trả về số điểm đã xoá hoàn toàn.
 * `background` mặc định lấy từ estimateBackground; không có nền thì không đổi gì.
 */
export function removeBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options: RemoveBackgroundOptions,
  background: Rgb | null = estimateBackground(data, width, height)
): number {
  if (!background || width === 0 || height === 0) return 0
  const threshold = (Math.min(100, Math.max(0, options.tolerance)) / 100) * MAX_DISTANCE
  const total = width * height
  const removed = new Uint8Array(total)
  const isBackground = (p: number): boolean => {
    const i = p * 4
    return data[i + 3]! < TRANSPARENT_ALPHA || distance(data, i, background) <= threshold
  }

  if (options.mode === 'global') {
    for (let p = 0; p < total; p++) if (isBackground(p)) removed[p] = 1
  } else {
    // Loang theo 4 hướng từ mọi điểm viền giống nền.
    const stack: number[] = []
    for (const p of borderIndices(width, height)) {
      if (!removed[p] && isBackground(p)) {
        removed[p] = 1
        stack.push(p)
      }
    }
    while (stack.length > 0) {
      const p = stack.pop()!
      const x = p % width
      const neighbors = [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width]
      for (const n of neighbors) {
        if (n < 0 || n >= total || removed[n]) continue
        if (isBackground(n)) {
          removed[n] = 1
          stack.push(n)
        }
      }
    }
  }

  let count = 0
  for (let p = 0; p < total; p++) {
    if (removed[p]) {
      data[p * 4 + 3] = 0
      count++
    }
  }

  if (options.feather && threshold > 0) {
    // Điểm còn đục sát vùng đã xoá: càng giống màu nền càng trong suốt (trong khoảng ngưỡng → 2× ngưỡng).
    for (let p = 0; p < total; p++) {
      if (removed[p]) continue
      const x = p % width
      const touches =
        (x > 0 && removed[p - 1]) ||
        (x < width - 1 && removed[p + 1]) ||
        (p >= width && removed[p - width]) ||
        (p + width < total && removed[p + width])
      if (!touches) continue
      const i = p * 4
      const d = distance(data, i, background)
      if (d < threshold * 2) {
        const keep = (d - threshold) / threshold
        data[i + 3] = Math.round(data[i + 3]! * Math.max(0, Math.min(1, keep)))
      }
    }
  }

  return count
}
