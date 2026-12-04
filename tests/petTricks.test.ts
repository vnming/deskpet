// Động tác biểu diễn: bay lên rồi hạ xuống, nhảy lên lộn một vòng rồi đáp.
import { describe, expect, it } from 'vitest'
import { FLIP_DURATION_MS, PetBehavior, type BehaviorEffect, type World } from '../src/main/behavior/PetBehavior'

const world: World = { minX: 100, maxX: 1800, floorY: 1000, minY: 0 }

function sequence(...values: number[]): () => number {
  let i = 0
  return () => values[Math.min(i++, values.length - 1)] ?? 0
}

function run(b: PetBehavior, from: number, until: number, w: World = world): BehaviorEffect[] {
  const all: BehaviorEffect[] = []
  for (let t = from; t <= until; t += 16) all.push(...b.tick(t, w))
  return all
}

const onFloor = { foot: { x: 900, y: 1000 } }

describe('bay', () => {
  it('bay lên, lượn rồi rơi tự do xuống sàn', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0))
    b.send({ type: 'trick', trick: 'fly' }, 0)
    b.tick(0, world)
    expect(b.state).toBe('fly')
    expect(b.nextTickDelay(0)).toBe(0)

    let highest = 1000
    let t = 16
    for (; t < 20_000 && b.state === 'fly'; t += 16) {
      b.tick(t, world)
      highest = Math.min(highest, b.foot.y)
    }
    expect(highest).toBeCloseTo(1000 - 250, 0) // random 0 = FLY_MIN_RISE
    expect(b.state).toBe('fall')
    const effects = run(b, t, t + 3000)
    expect(b.state).toBe('idle')
    expect(b.foot.y).toBe(1000)
    const landed = effects.find((e) => e.type === 'landed')
    expect(landed && landed.type === 'landed' && landed.speed).toBeGreaterThan(1000) // rơi nhanh như thả từ trên cao
  })

  it('không đủ chỗ phía trên thì không bay', () => {
    const b = new PetBehavior({ foot: { x: 900, y: 50 } }, {}, 0, sequence(0))
    b.send({ type: 'trick', trick: 'fly' }, 0)
    b.tick(0, { ...world, floorY: 50 })
    expect(b.state).toBe('idle')
  })

  it('rơi xuống thì đáp được lên gờ cửa sổ bên dưới', () => {
    const ledge = { id: 'w1', x1: 600, x2: 1400, y: 950, originX: 600 }
    const w: World = { ...world, surfaces: [ledge] }
    const b = new PetBehavior(onFloor, {}, 0, sequence(0))
    b.send({ type: 'trick', trick: 'fly' }, 0)
    run(b, 0, 20_000, w)
    expect(b.state).toBe('idle')
    expect(b.foot.y).toBe(950)
    expect(b.standingOnLedge).toBe(true)
  })

  it('chạm mép màn hình thì quay đầu, không bay ra ngoài', () => {
    const b = new PetBehavior({ foot: { x: 1790, y: 1000 } }, { walkSpeed: 200 }, 0, sequence(0))
    b.send({ type: 'trick', trick: 'fly' }, 0)
    const effects = run(b, 0, 20_000)
    expect(effects).toContainEqual({ type: 'facingChanged', facing: -1 })
    expect(b.foot.x).toBeLessThanOrEqual(1800)
  })

  it('bị kéo giữa chừng thì thôi bay', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0))
    b.send({ type: 'trick', trick: 'fly' }, 0)
    run(b, 0, 300)
    b.send({ type: 'dragStart' }, 300)
    expect(b.state).toBe('drag')
    b.send({ type: 'dragEnd' }, 320)
    run(b, 320, 3000)
    expect(b.state).toBe('idle')
    expect(b.foot.y).toBe(1000)
  })

  it('tự bay khi bật flyChance, không bao giờ khi tắt', () => {
    const on = new PetBehavior(onFloor, { flyChance: 0.5 }, 0, sequence(0, 0.1))
    on.tick(2500, world)
    expect(on.state).toBe('fly')

    const off = new PetBehavior(onFloor, { flyChance: 0, flipChance: 0, walkChance: 0 }, 0, sequence(0))
    run(off, 0, 30_000)
    expect(off.state).toBe('idle')
  })
})

describe('nhào lộn', () => {
  it('nhảy lên, báo renderer xoay một vòng, đáp xuống nhích tới trước', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0))
    b.send({ type: 'trick', trick: 'flip' }, 0)
    const start = b.tick(0, world)
    expect(b.state).toBe('flip')
    expect(start).toContainEqual({ type: 'flipStarted', direction: 1, durationMs: FLIP_DURATION_MS })

    b.tick(FLIP_DURATION_MS / 2, world)
    expect(b.foot.y).toBeCloseTo(1000 - 120, 0) // đỉnh ở giữa

    const end = run(b, FLIP_DURATION_MS / 2 + 16, FLIP_DURATION_MS + 32)
    expect(b.state).toBe('idle')
    expect(b.foot).toEqual({ x: 936, y: 1000 })
    const landed = end.find((e) => e.type === 'landed')
    expect(landed && landed.type === 'landed' && landed.speed).toBeGreaterThan(250) // đủ mạnh để nhún
  })

  it('nhìn sang trái thì lộn sang trái', () => {
    const b = new PetBehavior({ foot: { x: 900, y: 1000 }, facing: -1 }, {}, 0, sequence(0))
    b.send({ type: 'trick', trick: 'flip' }, 0)
    expect(b.tick(0, world)).toContainEqual({ type: 'flipStarted', direction: -1, durationMs: FLIP_DURATION_MS })
  })

  it('gờ biến mất trong lúc lộn thì rơi xuống sàn', () => {
    const ledge = { id: 'w1', x1: 600, x2: 1400, y: 700, originX: 600 }
    const b = new PetBehavior({ foot: { x: 900, y: 700 } }, {}, 0, sequence(0))
    b.tick(0, { ...world, surfaces: [ledge] })
    b.send({ type: 'trick', trick: 'flip' }, 0)
    b.tick(16, { ...world, surfaces: [ledge] })
    expect(b.state).toBe('flip')
    run(b, 32, FLIP_DURATION_MS + 3000)
    expect(b.state).toBe('idle')
    expect(b.foot.y).toBe(1000)
  })

  it('đang ngủ hoặc bị kéo thì không làm động tác', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0))
    b.send({ type: 'userIdle' }, 0)
    b.send({ type: 'trick', trick: 'flip' }, 0)
    b.tick(16, world)
    expect(b.state).toBe('sleep')
  })
})
