// Đi giữa nhiều màn hình: tính lối sang màn hình kề (petLayout.exitsFor) và mô phỏng nhân vật đi/nhảy/rơi qua mép nối.
import { describe, expect, it } from 'vitest'
import { PetBehavior, type World } from '../src/main/behavior/PetBehavior'
import { exitsFor, worldFor, type Rect } from '../src/main/petLayout'

const profile = {
  naturalWidth: 100,
  naturalHeight: 100,
  scale: 1,
  flipped: false,
  anchor: { x: 0.5, y: 1 },
  sheet: null
}

const A: Rect = { x: 0, y: 0, width: 1920, height: 1040 }
const B: Rect = { x: 1920, y: 0, width: 1920, height: 1040 }

describe('exitsFor', () => {
  it('hai màn hình cạnh nhau cùng cỡ: đi thẳng qua, sàn bằng nhau', () => {
    const a = exitsFor(profile, A, [A, B])
    expect(a.left).toBeUndefined()
    expect(a.right).toEqual({ x: worldFor(profile, B).minX, floorY: worldFor(profile, B).floorY, walk: true })
    expect(exitsFor(profile, B, [A, B]).left).toEqual({ x: worldFor(profile, A).maxX, floorY: 1040, walk: true })
  })

  it('màn hình kề cao hơn (căn đỉnh): từ màn thấp sang đi được, từ màn cao sang phải nhảy', () => {
    const tall: Rect = { x: 1920, y: 0, width: 2560, height: 1400 }
    expect(exitsFor(profile, A, [A, tall]).right).toMatchObject({ floorY: 1400, walk: true })
    expect(exitsFor(profile, tall, [A, tall]).left).toMatchObject({ floorY: 1040, walk: false })
  })

  it('có khe giữa hai màn hình hoặc không chồng nhau theo chiều dọc: không có lối', () => {
    expect(exitsFor(profile, A, [A, { ...B, x: 2000 }]).right).toBeUndefined()
    expect(exitsFor(profile, A, [A, { ...B, y: 1200 }]).right).toBeUndefined()
  })

  it('màn hình nằm trên/dưới không tính là lối đi ngang', () => {
    const below: Rect = { x: 0, y: 1080, width: 1920, height: 1040 }
    expect(exitsFor(profile, A, [A, below])).toEqual({})
  })
})

/** Hai "thế giới" theo màn hình chứa chân nhân vật, giống PetWindow.world(). */
function twoScreens(left: Rect, right: Rect, cross = true): (x: number) => World {
  const areas = [left, right]
  return (x) => {
    const area = x < right.x ? left : right
    const w = worldFor(profile, area)
    return cross ? { ...w, exits: exitsFor(profile, area, areas) } : w
  }
}

/** Nhân vật đứng gần mép phải màn trái, quyết định đi sang phải thật xa rồi đứng yên. */
function walker(x: number, y: number): PetBehavior {
  let i = 0
  // idle → đi (0.1 < walkChance) → hướng phải (0.9) → quãng tối đa (1) → sau đó luôn đứng yên (0.99).
  const values = [0, 0.1, 0.9, 1]
  return new PetBehavior({ foot: { x, y } }, { walkSpeed: 200, walkMaxDistance: 600 }, 0, () => values[i++] ?? 0.99)
}

function simulate(b: PetBehavior, worldAt: (x: number) => World, ms: number): void {
  for (let t = 0; t <= ms; t += 16) b.tick(t, worldAt(b.foot.x))
}

describe('đi giữa nhiều màn hình', () => {
  it('cùng độ cao sàn: đi thẳng qua mép nối sang màn bên phải', () => {
    const worldAt = twoScreens(A, B)
    const b = walker(1700, 1040)
    simulate(b, worldAt, 8000)
    expect(b.foot.x).toBeGreaterThan(1920)
    expect(b.foot.y).toBe(1040)
  })

  it('màn bên phải thấp hơn (sàn cao hơn): tới mép thì nhảy lên sàn bên đó', () => {
    const tallLeft: Rect = { x: 0, y: 0, width: 1920, height: 1400 }
    const shortRight: Rect = { x: 1920, y: 0, width: 1920, height: 1040 }
    const worldAt = twoScreens(tallLeft, shortRight)
    const b = walker(1700, 1400)
    let jumped = false
    for (let t = 0; t <= 8000; t += 16) {
      b.tick(t, worldAt(b.foot.x))
      if (b.state === 'jump') jumped = true
    }
    expect(jumped).toBe(true)
    expect(b.foot.x).toBeGreaterThan(1920)
    expect(b.foot.y).toBe(1040)
  })

  it('màn bên phải cao hơn (sàn thấp hơn): đi qua rồi rơi xuống sàn bên đó', () => {
    const tallRight: Rect = { x: 1920, y: 0, width: 2560, height: 1400 }
    const worldAt = twoScreens(A, tallRight)
    const b = walker(1700, 1040)
    simulate(b, worldAt, 8000)
    expect(b.foot.x).toBeGreaterThan(1920)
    expect(b.foot.y).toBe(1400)
  })

  it('bắt đầu ở dải mép nối sang màn hình phải nhảy tới: không rơi mãi, đáp xuống sàn màn hiện tại', () => {
    const tallLeft: Rect = { x: 0, y: 0, width: 1920, height: 1400 }
    const shortRight: Rect = { x: 1920, y: 0, width: 1920, height: 1040 }
    const worldAt = twoScreens(tallLeft, shortRight)
    const leftWorld = worldAt(0)
    // Chân nằm giữa maxX của màn trái và mép nối: ngoài khoảng x của sàn.
    const b = new PetBehavior({ foot: { x: 1900, y: 1400 } }, {}, 0, () => 0.99)
    simulate(b, worldAt, 3000)
    expect(b.foot.y).toBe(1400)
    expect(b.foot.x).toBeLessThanOrEqual(leftWorld.maxX)
    expect(b.state).not.toBe('fall')
  })

  it('bố cục thật: màn phụ cao bên trái, nhân vật neo mép trái ảnh: nhảy sang phải rồi đi về lại', () => {
    // Điểm neo x = 0: điểm đáp cũ nằm đúng đường nối, từng khiến nhân vật rơi mãi.
    const edgeProfile = { ...profile, naturalWidth: 180, naturalHeight: 320, scale: 0.77, anchor: { x: 0, y: 0.5 } }
    const S: Rect = { x: -1920, y: 0, width: 1920, height: 1080 }
    const P: Rect = { x: 0, y: 0, width: 1536, height: 816 }
    const areas = [S, P]
    const worldAt = (x: number): World => {
      const area = x < 0 ? S : P
      return { ...worldFor(edgeProfile, area), exits: exitsFor(edgeProfile, area, areas) }
    }
    const floorS = worldFor(edgeProfile, S).floorY
    const floorP = worldFor(edgeProfile, P).floorY

    const right = walker(-300, floorS)
    simulate(right, worldAt, 9000)
    expect(right.foot.x).toBeGreaterThan(0)
    expect(right.foot.y).toBe(floorP)

    let i = 0
    const values = [0, 0.1, 0.1, 1] // hướng trái
    const left = new PetBehavior({ foot: { x: 100, y: floorP } }, { walkSpeed: 200, walkMaxDistance: 600 }, 0, () => values[i++] ?? 0.99)
    simulate(left, worldAt, 9000)
    expect(left.foot.x).toBeLessThan(0)
    expect(left.foot.y).toBe(floorS)
  })

  it('tắt "Đi sang màn hình khác": dừng ở mép màn hình đang đứng', () => {
    const worldAt = twoScreens(A, B, false)
    const b = walker(1700, 1040)
    simulate(b, worldAt, 8000)
    expect(b.foot.x).toBeLessThanOrEqual(worldFor(profile, A).maxX)
  })

  it('chỉ có một màn hình: hành vi như cũ', () => {
    const b = walker(1700, 1040)
    simulate(b, () => ({ ...worldFor(profile, A), exits: exitsFor(profile, A, [A]) }), 8000)
    expect(b.foot.x).toBeLessThanOrEqual(worldFor(profile, A).maxX)
  })
})
