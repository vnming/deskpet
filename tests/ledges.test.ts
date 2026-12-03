import { describe, expect, it } from 'vitest'
import { PetBehavior, type Surface, type World } from '../src/main/behavior/PetBehavior'
import { computeLedges, ledgesForWorld } from '../src/main/ledges'
import { worldFor } from '../src/main/petLayout'

const box = (id: string, x: number, y: number, width: number, height: number) => ({ id, x, y, width, height })

describe('computeLedges', () => {
  it('mỗi cửa sổ cho một gờ ở mép trên', () => {
    expect(computeLedges([box('a', 100, 300, 500, 400)])).toEqual([
      { id: 'a', x1: 100, x2: 600, y: 300, originX: 100 }
    ])
  })

  it('cửa sổ phía trên che mất một đoạn ở giữa: gờ tách làm hai', () => {
    // b nằm dưới a theo z-order; a che đoạn 300..400 của mép trên b.
    const ledges = computeLedges([box('a', 300, 200, 100, 300), box('b', 100, 300, 500, 400)])
    expect(ledges.filter((l) => l.id === 'b').map((l) => [l.x1, l.x2])).toEqual([
      [100, 300],
      [400, 600]
    ])
  })

  it('cửa sổ phía trên không chạm tới đường mép thì không che', () => {
    const ledges = computeLedges([box('a', 300, 100, 100, 100), box('b', 100, 300, 500, 400)])
    expect(ledges.filter((l) => l.id === 'b')).toHaveLength(1)
  })

  it('bỏ đoạn quá ngắn', () => {
    const ledges = computeLedges([box('a', 110, 200, 480, 300), box('b', 100, 300, 500, 400)])
    expect(ledges.filter((l) => l.id === 'b')).toEqual([])
  })
})

describe('ledgesForWorld', () => {
  const world: World = { minX: 50, maxX: 1500, minY: 200, floorY: 816 }
  const ledge = (y: number, x1 = 100, x2 = 600): Surface => ({ id: 'w', x1, x2, y, originX: x1 })

  it('bỏ gờ quá cao (đầu nhân vật lòi khỏi màn hình) hoặc sát sàn', () => {
    expect(ledgesForWorld([ledge(150)], world)).toEqual([])
    expect(ledgesForWorld([ledge(812)], world)).toEqual([])
    expect(ledgesForWorld([ledge(400)], world)).toHaveLength(1)
  })

  it('cắt theo biên điểm chân được đứng', () => {
    expect(ledgesForWorld([ledge(400, 0, 300)], world)[0]).toMatchObject({ x1: 50, x2: 300 })
  })
})

describe('PetBehavior trên gờ cửa sổ', () => {
  const base: World = { minX: 0, maxX: 1500, minY: 100, floorY: 816 }
  const withLedge = (y = 400, x1 = 300, x2 = 700, originX = x1): World => ({
    ...base,
    surfaces: [{ id: 'win', x1, x2, y, originX }]
  })
  const run = (b: PetBehavior, w: World, from: number, to: number): void => {
    for (let t = from; t <= to; t += 16) b.tick(t, w)
  }

  it('thả phía trên gờ thì đáp xuống gờ, không rơi xuống sàn', () => {
    const b = new PetBehavior({ foot: { x: 500, y: 816 } }, {}, 0, () => 0.99)
    b.send({ type: 'dragStart' }, 0)
    b.send({ type: 'dragMove', foot: { x: 500, y: 200 } }, 16)
    b.send({ type: 'dragEnd' }, 32)
    run(b, withLedge(), 48, 3000)
    expect(b.foot).toEqual({ x: 500, y: 400 })
    expect(b.standingOnLedge).toBe(true)
  })

  it('thả ngoài phạm vi gờ thì rơi xuống sàn', () => {
    const b = new PetBehavior({ foot: { x: 900, y: 816 } }, {}, 0, () => 0.99)
    b.send({ type: 'dragStart' }, 0)
    b.send({ type: 'dragMove', foot: { x: 900, y: 200 } }, 16)
    b.send({ type: 'dragEnd' }, 32)
    run(b, withLedge(), 48, 3000)
    expect(b.foot.y).toBe(816)
    expect(b.standingOnLedge).toBe(false)
  })

  it('cửa sổ bị kéo đi thì nhân vật đi theo', () => {
    const b = new PetBehavior({ foot: { x: 500, y: 400 } }, { wanderEnabled: false }, 0, () => 0.99)
    b.tick(16, withLedge())
    expect(b.standingOnLedge).toBe(true)
    b.tick(32, withLedge(350, 400, 800, 400)) // dịch phải 100, lên 50
    expect(b.foot).toEqual({ x: 600, y: 350 })
  })

  it('cửa sổ đóng/thu nhỏ (gờ biến mất) thì rơi xuống sàn', () => {
    const b = new PetBehavior({ foot: { x: 500, y: 400 } }, { wanderEnabled: false }, 0, () => 0.99)
    b.tick(16, withLedge())
    b.tick(32, base)
    expect(b.state).toBe('fall')
    run(b, base, 48, 3000)
    expect(b.foot.y).toBe(816)
  })

  it('đi trên gờ thì dừng ở mép, hoặc nhảy xuống', () => {
    // Sát mép trái gờ nên buộc đi sang phải. random: idle 0 -> đi (0.1) -> quãng tối đa (1) -> tới mép: không nhảy (0.99)
    const stay = new PetBehavior({ foot: { x: 350, y: 400 } }, { walkSpeed: 200 }, 0, ((v) => () => v.shift() ?? 0.99)([0, 0.1, 1, 0.99]))
    run(stay, withLedge(), 16, 2500 + 2000)
    expect(stay.foot).toEqual({ x: 700, y: 400 })

    // ... khi tới mép: nhảy (0.1 < edgeHopChance) -> rơi xuống sàn
    const hop = new PetBehavior({ foot: { x: 350, y: 400 } }, { walkSpeed: 200 }, 0, ((v) => () => v.shift() ?? 0.99)([0, 0.1, 1, 0.1]))
    run(hop, withLedge(), 16, 2500 + 3000)
    expect(hop.foot.y).toBe(816)
    expect(hop.foot.x).toBeGreaterThan(700)
  })
})

describe('chỗ trống phía trên cửa sổ', () => {
  const workArea = { x: 0, y: 0, width: 1536, height: 816 }
  const profile = { naturalWidth: 192, naturalHeight: 192, scale: 1, flipped: false, anchor: { x: 0.5, y: 1 } }

  it('cửa sổ phóng to (mép trên ở y=0) không có chỗ đứng', () => {
    const world = worldFor(profile, workArea)
    expect(ledgesForWorld(computeLedges([box('max', 0, 0, 1536, 816)]), world)).toEqual([])
  })

  it('cửa sổ cách đỉnh ≥ 55% chiều cao nhân vật thì đứng được (bị cắt phần đầu), thấp hơn thì không', () => {
    const world = worldFor(profile, workArea) // minY ≈ 105,6
    expect(ledgesForWorld(computeLedges([box('a', 100, 120, 600, 500)]), world)).toHaveLength(1)
    expect(ledgesForWorld(computeLedges([box('b', 100, 90, 600, 500)]), world)).toEqual([])
  })
})

describe('PetBehavior tự leo lên gờ cửa sổ', () => {
  const FLOOR = 816
  const world = (surfaces: Surface[]): World => ({ minX: 0, maxX: 1500, minY: 100, floorY: FLOOR, surfaces })
  const ledge = (y: number, x1 = 450, x2 = 900, id = 'win'): Surface => ({ id, x1, x2, y, originX: x1 })
  /** random: lần đầu cho thời gian idle ban đầu, sau đó luôn thấp (đồng ý leo). */
  const lowRandom = (): number => 0
  const make = (config = {}, x = 500): PetBehavior =>
    new PetBehavior({ foot: { x, y: FLOOR } }, { climbChance: 1, jumpMaxRise: 300, jumpMaxReach: 380, ...config }, 0, lowRandom)
  const run = (b: PetBehavior, w: World, from: number, to: number): string[] => {
    const states = new Set<string>()
    for (let t = from; t <= to; t += 16) {
      b.tick(t, w)
      states.add(b.state)
    }
    return [...states]
  }

  it('nhảy từ sàn lên gờ gần đó và đáp đúng lên gờ', () => {
    const w = world([ledge(600)])
    const b = make()
    const states = run(b, w, 0, 6000)
    expect(states).toContain('jump')
    expect(b.foot.y).toBe(600)
    expect(b.standingOnLedge).toBe(true)
    expect(b.foot.x).toBeGreaterThanOrEqual(450)
    expect(b.foot.x).toBeLessThanOrEqual(900)
  })

  it('nhảy cao hơn rồi mới đáp: quỹ đạo vượt qua độ cao của gờ', () => {
    const w = world([ledge(600)])
    const b = make()
    let minY = Infinity
    for (let t = 0; t <= 6000; t += 16) {
      b.tick(t, w)
      minY = Math.min(minY, b.foot.y)
    }
    expect(minY).toBeLessThan(600) // bay lên cao hơn gờ rồi rơi xuống
    expect(minY).toBeGreaterThan(600 - 120)
  })

  it('đang bay lên thì đi xuyên qua gờ, không đáp giữa chừng', () => {
    const w = world([ledge(700, 300, 1100), ledge(500, 300, 1100, 'high')])
    const b = make({}, 600)
    run(b, w, 0, 9000)
    // Mục tiêu là gờ gần/thấp hơn (y=700); sau đó có thể nhảy tiếp lên gờ cao hơn, nhưng không bao giờ kẹt giữa chừng.
    expect([700, 500]).toContain(b.foot.y)
  })

  it('gờ quá cao hoặc quá xa thì không nhảy', () => {
    const tooHigh = run(make(), world([ledge(400)]), 0, 8000) // rise 416 > 300
    expect(tooHigh).not.toContain('jump')
    const tooFar = run(make({}, 100), world([ledge(600, 1000, 1400)]), 0, 8000) // cách ~900 > 380
    expect(tooFar).not.toContain('jump')
  })

  it('climbChance = 0 thì không bao giờ tự leo; ledge quá thấp (≤ 24 DIP) thì không cần nhảy', () => {
    expect(run(make({ climbChance: 0 }), world([ledge(600)]), 0, 8000)).not.toContain('jump')
    expect(run(make(), world([ledge(800)]), 0, 8000)).not.toContain('jump')
  })

  it('tắt đi lang thang thì không tự leo', () => {
    expect(run(make({ wanderEnabled: false }), world([ledge(600)]), 0, 8000)).not.toContain('jump')
  })

  it('gờ biến mất giữa lúc đang bay thì rơi xuống sàn', () => {
    const b = make()
    const withLedge = world([ledge(600)])
    for (let t = 0; t <= 2600 && b.state !== 'jump'; t += 16) b.tick(t, withLedge)
    expect(b.state).toBe('jump')
    for (let t = 2700; t <= 8000; t += 16) b.tick(t, world([]))
    expect(b.foot.y).toBe(FLOOR)
    expect(b.state).toBe('idle')
  })

  it('quay mặt về phía gờ khi nhảy, và đáp xong thì hiệu ứng landed', () => {
    const w = world([ledge(600, 800, 1200)])
    const b = make({}, 500)
    const effects: string[] = []
    for (let t = 0; t <= 6000; t += 16) for (const e of b.tick(t, w)) effects.push(e.type)
    expect(b.facing).toBe(1)
    expect(effects).toContain('landed')
  })

  it('đã đứng trên gờ thì không nhảy lại chính gờ đó, nhưng có thể nhảy lên gờ cao hơn', () => {
    const w = world([ledge(650, 450, 900, 'low'), ledge(450, 450, 900, 'up')])
    const b = new PetBehavior({ foot: { x: 600, y: 650 } }, { climbChance: 1, jumpMaxRise: 300 }, 0, lowRandom)
    run(b, w, 0, 9000)
    expect(b.foot.y).toBe(450)
  })
})

describe('giới hạn nhảy mặc định', () => {
  it('với cấu hình mặc định, nhảy được lên gờ cách sàn ~600 DIP', () => {
    const w: World = { minX: 0, maxX: 1500, minY: 100, floorY: 816, surfaces: [{ id: 'win', x1: 300, x2: 1100, y: 230, originX: 300 }] }
    const b = new PetBehavior({ foot: { x: 600, y: 816 } }, { climbChance: 1 }, 0, () => 0)
    for (let t = 0; t <= 8000; t += 16) b.tick(t, w)
    expect(b.foot.y).toBe(230)
  })
})
