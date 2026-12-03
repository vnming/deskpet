// Tính các "gờ" (mép trên cửa sổ) nhân vật có thể đứng. Hàm thuần, toạ độ DIP, test được.
import type { Surface, World } from './behavior/PetBehavior'
import type { Rect } from './petLayout'

/** Một cửa sổ trên màn hình. Danh sách truyền vào theo thứ tự từ trên xuống (z-order). */
export interface WindowBox extends Rect {
  id: string
}

/** Gờ ngắn hơn mức này thì bỏ (không đủ chỗ đứng). */
export const MIN_LEDGE_LENGTH = 40

type Interval = [number, number]

function subtract(intervals: Interval[], cut: Interval): Interval[] {
  const out: Interval[] = []
  for (const [a, b] of intervals) {
    if (cut[1] <= a || cut[0] >= b) {
      out.push([a, b])
      continue
    }
    if (cut[0] > a) out.push([a, cut[0]])
    if (cut[1] < b) out.push([cut[1], b])
  }
  return out
}

/**
 * Mép trên của mỗi cửa sổ, trừ các đoạn bị cửa sổ nằm trên nó (theo z-order) che mất.
 * `windows[0]` là cửa sổ trên cùng.
 */
export function computeLedges(windows: readonly WindowBox[], minLength = MIN_LEDGE_LENGTH): Surface[] {
  const ledges: Surface[] = []
  windows.forEach((w, index) => {
    const y = w.y
    let segments: Interval[] = [[w.x, w.x + w.width]]
    for (let j = 0; j < index && segments.length > 0; j++) {
      const o = windows[j]
      if (!o) continue
      // Cửa sổ phía trên phủ lên đường mép này.
      if (o.y <= y && y < o.y + o.height) segments = subtract(segments, [o.x, o.x + o.width])
    }
    for (const [x1, x2] of segments) {
      if (x2 - x1 >= minLength) ledges.push({ id: w.id, x1, x2, y, originX: w.x })
    }
  })
  return ledges
}

/**
 * Lọc gờ cho một nhân vật trong một vùng làm việc:
 *  - đủ khoảng trống phía trên để cả thân nhân vật nằm trong màn hình,
 *  - không trùng với sàn (taskbar),
 *  - cắt theo biên trái/phải mà điểm chân được phép đứng.
 */
export function ledgesForWorld(ledges: readonly Surface[], world: World, minLength = 24): Surface[] {
  const out: Surface[] = []
  for (const s of ledges) {
    // world.minY đã tính chiều cao nhân vật: thấp hơn mức này thì đầu lòi ra ngoài mép trên màn hình.
    if (s.y < world.minY) continue
    if (s.y >= world.floorY - 8) continue // sát sàn: coi như sàn
    const x1 = Math.max(s.x1, world.minX)
    const x2 = Math.min(s.x2, world.maxX)
    if (x2 - x1 >= minLength) out.push({ ...s, x1, x2 })
  }
  return out
}
