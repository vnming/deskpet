// Cắt nền ảnh nhân vật, chạy hoàn toàn offline trên mảng RGBA (ImageData.data).
// Cách làm giống các công cụ phổ biến (ezgif / ImageMagick "-fuzz -transparent") nhưng thêm các bước của
// công cụ keying chuyên nghiệp:
//   1. Màu nền: tự đoán (tối đa vài màu trên viền ảnh) hoặc người dùng chọn bằng ống hút.
//   2. So màu theo CIELAB (ΔE, gần với mắt người) thay vì RGB.
//   3. Loang từ mép (có thể đi theo độ chuyển màu để ăn được nền gradient/dither của GIF) hoặc xoá toàn ảnh.
//   4. Làm mềm viền, khử ám màu nền ở mép (decontaminate), thu viền, dọn đốm lấm tấm.

export interface Rgb {
  r: number
  g: number
  b: number
}

export interface RemoveBackgroundOptions {
  /** 0–100: độ sai khác màu (ΔE) còn được coi là nền. */
  tolerance: number
  /**
   * 'connected': chỉ xoá vùng nền nối liền với mép ảnh (giữ chi tiết cùng màu nằm bên trong nhân vật).
   * 'global': xoá mọi điểm gần màu nền, kể cả khoảng trống bị bao kín.
   */
  mode: 'connected' | 'global'
  /** Làm mềm viền: điểm sát vùng đã xoá mà hơi giống màu nền thì mờ dần thay vì cắt cứng. */
  feather: boolean
  /** Khử ám màu nền còn bám ở điểm bán trong suốt sát mép (hết quầng sáng/tối quanh nhân vật). */
  despill: boolean
  /** Thu viền vào trong bấy nhiêu px (0–3) để xoá quầng còn sót. */
  shrink: number
  /** Xoá các đốm đục nhỏ lẻ loi còn sót lại sau khi bỏ nền. */
  despeckle: boolean
}

export const DEFAULT_REMOVE_BACKGROUND: RemoveBackgroundOptions = {
  tolerance: 22,
  mode: 'connected',
  feather: true,
  despill: true,
  shrink: 0,
  despeckle: true
}

/** Điểm có alpha dưới ngưỡng này coi như đã trong suốt. */
const TRANSPARENT_ALPHA = 16
/** ΔE ứng với tolerance = 100. */
const MAX_DELTA_E = 60
/** Đi theo độ chuyển màu: hai điểm kề nhau lệch ≤ tỉ lệ này × ngưỡng thì loang tiếp (tối đa GRADIENT_REACH × ngưỡng so với màu nền). */
const GRADIENT_STEP = 0.35
const GRADIENT_REACH = 4
/** Hai màu nền cách nhau dưới ΔE này coi là một. */
const SAME_COLOR_DELTA_E = 8

// ---------- Màu ----------

type Lab = [number, number, number]

function srgbToLinear(v: number): number {
  const c = v / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function labF(t: number): number {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116
}

export function rgbToLab(r: number, g: number, b: number): Lab {
  const lr = srgbToLinear(r)
  const lg = srgbToLinear(g)
  const lb = srgbToLinear(b)
  const x = labF((lr * 0.4124 + lg * 0.3576 + lb * 0.1805) / 0.95047)
  const y = labF(lr * 0.2126 + lg * 0.7152 + lb * 0.0722)
  const z = labF((lr * 0.0193 + lg * 0.1192 + lb * 0.9505) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

export function deltaE(a: Lab, b: Lab): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

/** Bộ đo khoảng cách tới các màu nền, có cache theo màu (GIF chỉ có ≤ 256 màu mỗi khung nên rất nhanh). */
function colorMeter(colors: Rgb[]) {
  const labs = colors.map((c) => rgbToLab(c.r, c.g, c.b))
  const labCache = new Map<number, Lab>()
  const distCache = new Map<number, { d: number; index: number }>()
  const labOf = (key: number): Lab => {
    let lab = labCache.get(key)
    if (!lab) {
      lab = rgbToLab(key >> 16, (key >> 8) & 255, key & 255)
      labCache.set(key, lab)
    }
    return lab
  }
  return {
    labOf,
    /** ΔE nhỏ nhất tới một màu nền và màu nền đó. */
    nearest(key: number): { d: number; index: number } {
      let hit = distCache.get(key)
      if (!hit) {
        const lab = labOf(key)
        hit = { d: Infinity, index: 0 }
        labs.forEach((bg, index) => {
          const d = deltaE(lab, bg)
          if (d < hit!.d) hit = { d, index }
        })
        distCache.set(key, hit)
      }
      return hit
    }
  }
}

const keyAt = (data: Uint8ClampedArray, p: number): number => (data[p * 4]! << 16) | (data[p * 4 + 1]! << 8) | data[p * 4 + 2]!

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

// ---------- Đoán màu nền ----------

/**
 * Các màu nền ước lượng từ viền ảnh (tối đa `max` màu, mỗi màu chiếm ≥ 12% viền đục), nhiều nhất trước.
 * Rỗng nếu viền phần lớn đã trong suốt (ảnh đã bỏ nền sẵn).
 */
export function estimateBackgrounds(data: Uint8ClampedArray, width: number, height: number, max = 3): Rgb[] {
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
    // Gom theo 16 mức mỗi kênh để nhiễu nén / dither không chia nhỏ nhóm.
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const bucket = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 }
    bucket.count++
    bucket.r += r
    bucket.g += g
    bucket.b += b
    buckets.set(key, bucket)
  }
  if (opaque * 2 < border.length) return []

  const groups: { count: number; color: Rgb; lab: Lab }[] = []
  for (const bucket of [...buckets.values()].sort((a, b) => b.count - a.count)) {
    const color = {
      r: Math.round(bucket.r / bucket.count),
      g: Math.round(bucket.g / bucket.count),
      b: Math.round(bucket.b / bucket.count)
    }
    const lab = rgbToLab(color.r, color.g, color.b)
    const same = groups.find((g) => deltaE(g.lab, lab) < SAME_COLOR_DELTA_E)
    if (same) same.count += bucket.count
    else groups.push({ count: bucket.count, color, lab })
  }
  return groups
    .sort((a, b) => b.count - a.count)
    .filter((g, i) => i === 0 || g.count >= opaque * 0.12)
    .slice(0, max)
    .map((g) => g.color)
}

/** Một màu nền chính (tương thích chỗ cũ). */
export function estimateBackground(data: Uint8ClampedArray, width: number, height: number): Rgb | null {
  return estimateBackgrounds(data, width, height, 1)[0] ?? null
}

/** Ảnh còn nền (viền phần lớn đục) không. Dùng để gợi ý nút "Bỏ nền". */
export function hasBackground(data: Uint8ClampedArray, width: number, height: number): boolean {
  return estimateBackgrounds(data, width, height, 1).length > 0
}

/** Màu tại một điểm (dùng cho ống hút). */
export function colorAt(data: Uint8ClampedArray, width: number, x: number, y: number): Rgb {
  const i = (Math.floor(y) * width + Math.floor(x)) * 4
  return { r: data[i] ?? 0, g: data[i + 1] ?? 0, b: data[i + 2] ?? 0 }
}

/** Thêm màu vào danh sách nếu chưa có màu gần giống. */
export function addColor(colors: Rgb[], color: Rgb): Rgb[] {
  const lab = rgbToLab(color.r, color.g, color.b)
  if (colors.some((c) => deltaE(rgbToLab(c.r, c.g, c.b), lab) < SAME_COLOR_DELTA_E / 2)) return colors
  return [...colors, color]
}

// ---------- Bỏ nền ----------

/**
 * Bỏ nền tại chỗ trên `data` (RGBA). Trả về số điểm đã xoá hoàn toàn.
 * `colors` mặc định lấy từ estimateBackgrounds; rỗng thì không đổi gì.
 */
export function removeBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options: RemoveBackgroundOptions,
  colors: Rgb[] = estimateBackgrounds(data, width, height)
): number {
  if (colors.length === 0 || width === 0 || height === 0) return 0
  const threshold = (Math.min(100, Math.max(0, options.tolerance)) / 100) * MAX_DELTA_E
  const total = width * height
  const meter = colorMeter(colors)
  const removed = new Uint8Array(total)
  const transparent = (p: number): boolean => data[p * 4 + 3]! < TRANSPARENT_ALPHA
  const near = (p: number): number => meter.nearest(keyAt(data, p)).d

  if (options.mode === 'global') {
    for (let p = 0; p < total; p++) if (transparent(p) || near(p) <= threshold) removed[p] = 1
  } else {
    const stack: number[] = []
    for (const p of borderIndices(width, height)) {
      if (!removed[p] && (transparent(p) || near(p) <= threshold)) {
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
        let accept = transparent(n)
        if (!accept) {
          const d = near(n)
          accept = d <= threshold
          // Nền gradient/dither: đi tiếp nếu điểm kề gần như cùng màu với điểm nền vừa loang tới.
          if (!accept && threshold > 0 && d <= threshold * GRADIENT_REACH && !transparent(p)) {
            accept = deltaE(meter.labOf(keyAt(data, n)), meter.labOf(keyAt(data, p))) <= threshold * GRADIENT_STEP
          }
        }
        if (accept) {
          removed[n] = 1
          stack.push(n)
        }
      }
    }
  }

  if (options.despeckle) despeckle(data, width, height, removed)

  let count = 0
  for (let p = 0; p < total; p++) {
    if (removed[p]) {
      data[p * 4 + 3] = 0
      count++
    }
  }

  for (let i = 0; i < Math.min(3, Math.max(0, Math.round(options.shrink))); i++) count += erode(data, width, height, removed)

  if (options.feather || options.despill) matteEdges(data, width, height, removed, colors, meter, options)

  return count
}

/** Độ rộng dải mép (px) được tách màu. */
const EDGE_BAND = 2
/** Màu nhân vật gần như trùng màu nền thì không tách được (chia cho số quá nhỏ). */
const MIN_UNMIX_DISTANCE = 24

/**
 * Tách màu ở dải mép (như keying chuyên nghiệp): điểm mép C được coi là pha giữa màu nền B và màu nhân vật F
 * ở ngay bên trong. Độ đục a = (C−B)·(F−B) / |F−B|², màu thật = (C − (1−a)·B) / a.
 * Nhờ vậy mép khử răng cưa pha màu nền (quầng sáng/tối quanh nhân vật) thành viền mịn đúng màu nhân vật.
 */
function matteEdges(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  removed: Uint8Array,
  colors: Rgb[],
  meter: ReturnType<typeof colorMeter>,
  options: RemoveBackgroundOptions
): void {
  const total = width * height
  // Khoảng cách (theo số bước 4 hướng) tới vùng đã xoá, chỉ tính trong dải mép.
  const ring = new Uint8Array(total)
  let frontier: number[] = []
  for (let p = 0; p < total; p++) if (removed[p]) frontier.push(p)
  for (let level = 1; level <= EDGE_BAND + 1 && frontier.length > 0; level++) {
    const next: number[] = []
    for (const p of frontier) {
      const x = p % width
      for (const n of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width]) {
        if (n < 0 || n >= total || removed[n] || ring[n]) continue
        ring[n] = level
        next.push(n)
      }
    }
    frontier = next
  }

  const updates: { i: number; a: number; rgb: [number, number, number] }[] = []
  for (let p = 0; p < total; p++) {
    const level = ring[p]!
    if (level === 0 || level > EDGE_BAND) continue
    const i = p * 4
    const c = [data[i]!, data[i + 1]!, data[i + 2]!] as const
    const bg = colors[meter.nearest(keyAt(data, p)).index]!
    const b = [bg.r, bg.g, bg.b] as const

    // Màu nhân vật F: điểm nằm sâu hơn (xa vùng đã xoá hơn) trong bán kính 2, khác màu nền nhất.
    let f: readonly [number, number, number] | null = null
    let best = -1
    const x0 = p % width
    const y0 = (p - x0) / width
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const x = x0 + dx
        const y = y0 + dy
        if (x < 0 || y < 0 || x >= width || y >= height) continue
        const n = y * width + x
        if (removed[n] || (ring[n]! !== 0 && ring[n]! <= level)) continue
        const d = meter.nearest(keyAt(data, n)).d
        if (d > best) {
          best = d
          f = [data[n * 4]!, data[n * 4 + 1]!, data[n * 4 + 2]!]
        }
      }
    }
    if (!f) continue

    const fb = [f[0] - b[0], f[1] - b[1], f[2] - b[2]]
    const len2 = fb[0]! * fb[0]! + fb[1]! * fb[1]! + fb[2]! * fb[2]!
    if (len2 < MIN_UNMIX_DISTANCE * MIN_UNMIX_DISTANCE) continue
    const a = Math.max(0, Math.min(1, ((c[0] - b[0]) * fb[0]! + (c[1] - b[1]) * fb[1]! + (c[2] - b[2]) * fb[2]!) / len2))
    if (a >= 0.97) continue

    const alpha = options.feather ? (a < 0.08 ? 0 : a) : 1
    let rgb: [number, number, number] = [c[0], c[1], c[2]]
    if (options.despill && a > 0.05) {
      rgb = [0, 1, 2].map((k) => Math.max(0, Math.min(255, Math.round((c[k]! - (1 - a) * b[k]!) / a)))) as [number, number, number]
    }
    updates.push({ i, a: alpha, rgb })
  }
  // Ghi sau khi tính xong để điểm vừa sửa không làm lệch màu F của điểm bên cạnh.
  for (const { i, a, rgb } of updates) {
    data[i] = rgb[0]
    data[i + 1] = rgb[1]
    data[i + 2] = rgb[2]
    data[i + 3] = Math.round(data[i + 3]! * a)
  }
}

/** Thu viền 1 px: điểm đục kề vùng đã xoá cũng bị xoá. Trả về số điểm xoá thêm. */
function erode(data: Uint8ClampedArray, width: number, height: number, removed: Uint8Array): number {
  const total = width * height
  const edge: number[] = []
  for (let p = 0; p < total; p++) {
    if (removed[p]) continue
    const x = p % width
    if (
      (x > 0 && removed[p - 1]) ||
      (x < width - 1 && removed[p + 1]) ||
      (p >= width && removed[p - width]) ||
      (p + width < total && removed[p + width])
    ) {
      edge.push(p)
    }
  }
  for (const p of edge) {
    removed[p] = 1
    data[p * 4 + 3] = 0
  }
  return edge.length
}

/** Xoá các cụm điểm đục nhỏ (8 hướng) không dính vào phần chính của nhân vật: vết nền sót, nhiễu nén. */
function despeckle(data: Uint8ClampedArray, width: number, height: number, removed: Uint8Array): void {
  const total = width * height
  const minSize = Math.max(4, Math.round(total * 0.0005))
  const seen = new Uint8Array(total)
  const solid = (p: number): boolean => !removed[p] && data[p * 4 + 3]! >= TRANSPARENT_ALPHA
  const stack: number[] = []
  for (let start = 0; start < total; start++) {
    if (seen[start] || !solid(start)) continue
    const cluster: number[] = []
    stack.push(start)
    seen[start] = 1
    while (stack.length > 0) {
      const p = stack.pop()!
      if (cluster.length <= minSize) cluster.push(p)
      const x = p % width
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if ((dx === 0 && dy === 0) || x + dx < 0 || x + dx >= width) continue
          const n = p + dy * width + dx
          if (n < 0 || n >= total || seen[n] || !solid(n)) continue
          seen[n] = 1
          stack.push(n)
        }
      }
    }
    if (cluster.length < minSize) for (const p of cluster) removed[p] = 1
  }
}
