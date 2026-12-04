// Tính toán vị trí/kích thước cửa sổ nhân vật. Hàm thuần, không phụ thuộc Electron.
// Quy ước: mọi toạ độ là DIP (device-independent pixel) giống module `screen` của Electron.
// Vị trí nhân vật được lưu bằng "điểm chân" (foot) = toạ độ điểm neo trên màn hình,
// nhờ vậy khi đổi kích thước hoặc lật ảnh, chân nhân vật vẫn đứng yên một chỗ.
import { frameSize } from '../shared/sprite'
import type { Anchor, CharacterProfile, Point, SpriteSheet } from '../shared/types'
import type { World } from './behavior/PetBehavior'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface Size {
  width: number
  height: number
}

type LayoutProfile = Pick<CharacterProfile, 'naturalWidth' | 'naturalHeight' | 'scale' | 'flipped' | 'anchor'> & {
  sheet?: SpriteSheet | null
}

export { frameSize }

/** Kích thước hiển thị sau khi scale (giữ tỉ lệ), làm tròn, tối thiểu 1px. */
export function spriteSize(profile: LayoutProfile, scale = profile.scale): Size {
  const frame = frameSize(profile)
  return {
    width: Math.max(1, Math.round(frame.width * scale)),
    height: Math.max(1, Math.round(frame.height * scale))
  }
}

/** Điểm neo thực tế sau khi lật ảnh. */
export function effectiveAnchor(profile: LayoutProfile): Anchor {
  return { x: profile.flipped ? 1 - profile.anchor.x : profile.anchor.x, y: profile.anchor.y }
}

/** Bounds cửa sổ sao cho điểm neo nằm đúng tại `foot`. Toạ độ đã làm tròn. */
export function boundsForFoot(profile: LayoutProfile, foot: Point, scale = profile.scale): Rect {
  const size = spriteSize(profile, scale)
  const anchor = effectiveAnchor(profile)
  return {
    x: Math.round(foot.x - anchor.x * size.width),
    y: Math.round(foot.y - anchor.y * size.height),
    width: size.width,
    height: size.height
  }
}

/** Ngược lại với boundsForFoot. */
export function footFromBounds(profile: LayoutProfile, bounds: Rect): Point {
  const anchor = effectiveAnchor(profile)
  return { x: bounds.x + anchor.x * bounds.width, y: bounds.y + anchor.y * bounds.height }
}

/** Vị trí mặc định: góc dưới phải vùng làm việc, đứng trên taskbar. */
export function defaultFoot(profile: LayoutProfile, workArea: Rect, margin = 24): Point {
  const size = spriteSize(profile)
  const anchor = effectiveAnchor(profile)
  return {
    x: workArea.x + workArea.width - margin - (1 - anchor.x) * size.width,
    y: workArea.y + workArea.height - (1 - anchor.y) * size.height
  }
}

/** Dời điểm chân sao cho toàn bộ cửa sổ nằm trong vùng làm việc. */
export function clampFoot(profile: LayoutProfile, foot: Point, workArea: Rect, scale = profile.scale): Point {
  const size = spriteSize(profile, scale)
  const anchor = effectiveAnchor(profile)
  const minX = workArea.x + anchor.x * size.width
  const maxX = workArea.x + workArea.width - (1 - anchor.x) * size.width
  const minY = workArea.y + anchor.y * size.height
  const maxY = workArea.y + workArea.height - (1 - anchor.y) * size.height
  return {
    // Nếu nhân vật lớn hơn vùng làm việc thì ưu tiên cạnh trái/trên.
    x: maxX < minX ? minX : Math.min(maxX, Math.max(minX, foot.x)),
    y: maxY < minY ? minY : Math.min(maxY, Math.max(minY, foot.y))
  }
}

/**
 * Vùng điểm chân được phép di chuyển trong một workArea:
 * cả cửa sổ nằm trong workArea, sàn là mép dưới workArea (mặt taskbar khi taskbar ở dưới).
 */
/**
 * Tỉ lệ chiều cao nhân vật được phép lòi ra ngoài mép trên màn hình. Cho phép một phần để nhân vật vẫn đứng
 * được trên cửa sổ có mép trên không quá sát đỉnh màn hình (cần chỗ trống ≥ (1 − HEADROOM_CLIP) × chiều cao).
 */
export const HEADROOM_CLIP = 0.45

export function worldFor(profile: LayoutProfile, workArea: Rect, scale = profile.scale): World {
  const size = spriteSize(profile, scale)
  const anchor = effectiveAnchor(profile)
  const minX = workArea.x + anchor.x * size.width
  const maxX = workArea.x + workArea.width - (1 - anchor.x) * size.width
  return {
    minX,
    // Nhân vật rộng hơn màn hình: cho đứng yên ở mép trái.
    maxX: Math.max(minX, maxX),
    floorY: workArea.y + workArea.height - (1 - anchor.y) * size.height,
    minY: workArea.y + anchor.y * size.height * (1 - HEADROOM_CLIP)
  }
}

// ---------- Bong bóng thoại ----------

/** Chiều cao mũi nhọn bong bóng và khoảng hở tới đầu nhân vật (DIP). */
export const BUBBLE_TAIL = 10
export const BUBBLE_GAP = 2
/** Khoảng cách tối thiểu từ bong bóng tới mép vùng làm việc. */
export const BUBBLE_MARGIN = 6
/** Mũi nhọn cách mép bong bóng tối thiểu (để không lòi ra ngoài góc bo). */
const TAIL_INSET = 16

export interface BubblePlacement {
  /** Bounds cửa sổ (DIP, số nguyên) chứa cả ảnh và bong bóng. */
  window: Rect
  placement: 'above' | 'below'
  /** Mép trái bong bóng so với tâm ngang của ảnh. */
  offsetX: number
  /** Vị trí mũi nhọn tính từ mép trái bong bóng. */
  tailX: number
}

/**
 * Đặt bong bóng phía trên ảnh (hoặc phía dưới nếu không đủ chỗ), dịch ngang để không tràn
 * khỏi vùng làm việc khi nhân vật đứng sát mép.
 *
 * Cửa sổ được nới ĐỐI XỨNG quanh tâm ảnh: renderer chỉ cần canh giữa ảnh bằng CSS, nên ảnh
 * không bị giật khi cửa sổ đổi kích thước (setBounds và lần vẽ của renderer không đồng bộ).
 */
export function placeBubble(sprite: Rect, bubble: Size, workArea: Rect): BubblePlacement {
  const cx = sprite.x + sprite.width / 2
  const minLeft = workArea.x + BUBBLE_MARGIN
  const maxLeft = workArea.x + workArea.width - BUBBLE_MARGIN - bubble.width
  const left = maxLeft < minLeft ? minLeft : Math.min(maxLeft, Math.max(minLeft, cx - bubble.width / 2))

  const extra = bubble.height + BUBBLE_TAIL + BUBBLE_GAP
  const placement = sprite.y - extra >= workArea.y ? 'above' : 'below'

  const reach = Math.max(cx - left, left + bubble.width - cx)
  const pad = Math.max(0, Math.ceil(reach - sprite.width / 2))
  const window: Rect = {
    x: sprite.x - pad,
    y: placement === 'above' ? sprite.y - extra : sprite.y,
    width: sprite.width + 2 * pad,
    height: sprite.height + extra
  }

  const tailMin = Math.min(TAIL_INSET, bubble.width / 2)
  const tailX = Math.min(bubble.width - tailMin, Math.max(tailMin, cx - left))
  return { window, placement, offsetX: left - cx, tailX }
}

export function rectContains(rect: Rect, point: Point): boolean {
  return (
    point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height
  )
}

// ---------- Đi sang màn hình khác ----------

/** Hai màn hình coi là kề nhau nếu mép cách nhau không quá chừng này (DIP, sai số làm tròn khi khác DPI). */
const ADJACENT_TOLERANCE = 2
/**
 * Điểm sang màn hình kề luôn lùi vào trong nó ít nhất chừng này (DIP). Điểm nằm đúng trên đường nối thì cách đều
 * hai màn hình, có thể vẫn bị tính là màn hình cũ (vd. nhân vật có điểm neo ở mép trái/phải ảnh).
 */
const EXIT_INSET = 8

/**
 * Lối sang màn hình kề trái/phải của vùng làm việc `area`: màn hình có mép dọc chạm mép `area` và chồng lên nhau
 * theo chiều dọc. Đi thẳng qua được nếu sàn hiện tại nằm trong màn hình kề, nếu không thì phải nhảy sang.
 */
export function exitsFor(
  profile: LayoutProfile,
  area: Rect,
  areas: readonly Rect[],
  scale = profile.scale,
  wrap = false
): NonNullable<World['exits']> {
  const here = worldFor(profile, area, scale)
  const exits: NonNullable<World['exits']> = {}
  for (const other of areas) {
    if (other.x === area.x && other.y === area.y && other.width === area.width && other.height === area.height) continue
    const overlap = Math.min(area.y + area.height, other.y + other.height) - Math.max(area.y, other.y)
    if (overlap <= 0) continue
    const there = worldFor(profile, other, scale)
    const walk = here.floorY >= other.y && here.floorY <= other.y + other.height
    if (Math.abs(other.x - (area.x + area.width)) <= ADJACENT_TOLERANCE) {
      const x = Math.max(there.minX, Math.min(there.maxX, other.x + EXIT_INSET))
      if (!exits.right || there.floorY > exits.right.floorY) exits.right = { x, floorY: there.floorY, walk }
    } else if (Math.abs(other.x + other.width - area.x) <= ADJACENT_TOLERANCE) {
      const x = Math.min(there.maxX, Math.max(there.minX, other.x + other.width - EXIT_INSET))
      if (!exits.left || there.floorY > exits.left.floorY) exits.left = { x, floorY: there.floorY, walk }
    }
  }
  if (wrap) addWrapExits(profile, area, areas, scale, exits)
  return exits
}

/**
 * Đi xuyên mép ngoài cùng: màn hình nằm tận cùng bên phải (mép phải xa nhất trong cả bàn làm việc) có lối
 * "xuyên" sang tận cùng bên trái của màn hình nằm xa nhất bên trái, và ngược lại. Không có màn hình nào khác ở
 * phía bên kia (vd. chỉ có 1 màn hình) thì xuyên sang mép đối diện của chính màn hình đó.
 */
function addWrapExits(
  profile: LayoutProfile,
  area: Rect,
  areas: readonly Rect[],
  scale: number,
  exits: NonNullable<World['exits']>
): void {
  const right = (r: Rect): number => r.x + r.width
  const farRight = Math.max(...areas.map(right))
  const farLeft = Math.min(...areas.map((r) => r.x))
  const same = (r: Rect): boolean => r.x === area.x && r.y === area.y && r.width === area.width && r.height === area.height
  // Nhiều màn hình cùng nằm ngoài cùng (xếp chồng dọc): chọn cái có đáy thấp nhất, gần taskbar quen thuộc nhất.
  const lowest = (list: Rect[]): Rect | undefined => list.sort((a, b) => right(b) - right(a) || b.y + b.height - (a.y + a.height))[0]
  if (!exits.right && Math.abs(right(area) - farRight) <= ADJACENT_TOLERANCE) {
    const target =
      lowest(areas.filter((r) => !same(r) && Math.abs(r.x - farLeft) <= ADJACENT_TOLERANCE)) ??
      (Math.abs(area.x - farLeft) <= ADJACENT_TOLERANCE ? area : undefined)
    if (target) {
      const there = worldFor(profile, target, scale)
      exits.right = { x: there.minX, floorY: there.floorY, walk: false, wrap: true }
    }
  }
  if (!exits.left && Math.abs(area.x - farLeft) <= ADJACENT_TOLERANCE) {
    const target =
      lowest(areas.filter((r) => !same(r) && Math.abs(right(r) - farRight) <= ADJACENT_TOLERANCE)) ??
      (Math.abs(right(area) - farRight) <= ADJACENT_TOLERANCE ? area : undefined)
    if (target) {
      const there = worldFor(profile, target, scale)
      exits.left = { x: there.maxX, floorY: there.floorY, walk: false, wrap: true }
    }
  }
}
