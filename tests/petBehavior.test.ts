import { describe, expect, it } from 'vitest'
import { PetBehavior, type BehaviorEffect, type World } from '../src/main/behavior/PetBehavior'

const world: World = { minX: 100, maxX: 1800, floorY: 1000, minY: 0 }

/** Số ngẫu nhiên giả lập: trả lần lượt các giá trị cho trước, hết thì lặp lại giá trị cuối. */
function sequence(...values: number[]): () => number {
  let i = 0
  return () => values[Math.min(i++, values.length - 1)] ?? 0
}

/** Chạy tick liên tục mỗi 16ms cho tới `until`. Trả về toàn bộ effect. */
function run(b: PetBehavior, from: number, until: number, w: World = world): BehaviorEffect[] {
  const all: BehaviorEffect[] = []
  for (let t = from; t <= until; t += 16) all.push(...b.tick(t, w))
  return all
}

const onFloor = { foot: { x: 900, y: 1000 } }

describe('PetBehavior', () => {
  it('bắt đầu ở idle, không cần tick theo frame', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0))
    expect(b.state).toBe('idle')
    expect(b.nextTickDelay(0)).toBe(2500) // idleMinMs với random = 0
  })

  it('hết thời gian idle thì đi theo hướng ngẫu nhiên, đi đủ quãng thì dừng', () => {
    // idle ban đầu = 2500ms; quyết định: đi (0.1 < 0.6), hướng phải (0.9), quãng = min (0)
    const b = new PetBehavior(onFloor, { walkSpeed: 100 }, 0, sequence(0, 0.1, 0.9, 0, 0))
    b.tick(2500, world)
    expect(b.state).toBe('walk')
    expect(b.facing).toBe(1)
    expect(b.nextTickDelay(2500)).toBe(0)

    run(b, 2516, 2500 + 900)
    expect(b.state).toBe('idle')
    expect(b.foot.x).toBeCloseTo(980, 0) // đi đúng 80 DIP (walkMinDistance)
  })

  it('quay mặt sang trái khi đi sang trái', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0, 0.1, 0.1, 0))
    const effects = b.tick(2500, world)
    expect(b.facing).toBe(-1)
    expect(effects).toContainEqual({ type: 'facingChanged', facing: -1 })
  })

  it('sát mép trái thì luôn đi sang phải', () => {
    const b = new PetBehavior({ foot: { x: 110, y: 1000 } }, {}, 0, sequence(0, 0.1, 0.0, 0))
    b.tick(2500, world)
    expect(b.facing).toBe(1)
  })

  it('đi tới mép màn hình thì dừng lại, không vượt mép', () => {
    const b = new PetBehavior({ foot: { x: 1700, y: 1000 } }, { walkSpeed: 500 }, 0, sequence(0, 0.1, 0.9, 1, 0))
    b.tick(2500, world)
    expect(b.state).toBe('walk')
    run(b, 2516, 4000)
    expect(b.foot.x).toBe(1800)
    expect(b.state).toBe('idle')
  })

  it('tắt đi lang thang thì chỉ đứng yên', () => {
    const b = new PetBehavior(onFloor, { wanderEnabled: false }, 0, sequence(0))
    run(b, 0, 20_000)
    expect(b.state).toBe('idle')
    expect(b.foot).toEqual(onFloor.foot)
  })

  it('tắt đi lang thang khi đang đi thì dừng ngay', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0, 0.1, 0.9, 0))
    b.tick(2500, world)
    b.send({ type: 'configure', config: { wanderEnabled: false } }, 2600)
    expect(b.state).toBe('idle')
  })

  it('kéo, thả giữa không trung thì rơi và tiếp đất trên sàn', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0.99))
    b.send({ type: 'dragStart' }, 100)
    expect(b.state).toBe('drag')
    b.send({ type: 'dragMove', foot: { x: 500, y: 300 } }, 116)
    expect(b.foot).toEqual({ x: 500, y: 300 })
    expect(b.facing).toBe(-1) // kéo sang trái thì quay trái

    b.send({ type: 'dragEnd' }, 132)
    expect(b.state).toBe('fall')
    const effects = run(b, 148, 3000)
    expect(b.state).toBe('idle')
    expect(b.foot).toEqual({ x: 500, y: 1000 })
    const landed = effects.find((e) => e.type === 'landed')
    expect(landed && landed.type === 'landed' && landed.speed).toBeGreaterThan(500)
  })

  it('thả ngay trên sàn thì tiếp đất ngay ở tick đầu', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0.99))
    b.send({ type: 'dragStart' }, 0)
    b.send({ type: 'dragEnd' }, 10)
    const effects = b.tick(26, world)
    expect(b.state).toBe('idle')
    expect(effects.some((e) => e.type === 'landed')).toBe(true)
  })

  it('kéo ra ngoài mép rồi thả thì bị kéo về trong màn hình', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0.99))
    b.send({ type: 'dragStart' }, 0)
    b.send({ type: 'dragMove', foot: { x: 5000, y: 200 } }, 16)
    b.send({ type: 'dragEnd' }, 32)
    run(b, 48, 3000)
    expect(b.foot).toEqual({ x: 1800, y: 1000 })
  })

  it('đang đứng mà sàn tụt xuống (taskbar tự ẩn) thì rơi theo', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0.99))
    run(b, 0, 2000, { ...world, floorY: 1040 })
    expect(b.foot.y).toBe(1040)
    expect(b.state).toBe('idle')
  })

  it('sàn dâng lên thì đặt lại lên sàn', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0.99))
    b.tick(16, { ...world, floorY: 960 })
    expect(b.foot.y).toBe(960)
  })

  it('talk thì nói rồi quay về idle', () => {
    const b = new PetBehavior(onFloor, { talkDurationMs: 1000 }, 0, sequence(0.99))
    const effects = b.send({ type: 'talk' }, 100)
    expect(b.state).toBe('talk')
    expect(effects).toContainEqual({ type: 'talkStarted' })
    expect(b.nextTickDelay(100)).toBe(1000)
    b.tick(1100, world)
    expect(b.state).toBe('idle')
  })

  it('talk khi đang nói thì nói lại từ đầu', () => {
    const b = new PetBehavior(onFloor, { talkDurationMs: 1000 }, 0, sequence(0.99))
    b.send({ type: 'talk' }, 0)
    expect(b.send({ type: 'talk' }, 800)).toContainEqual({ type: 'talkStarted' })
    b.tick(1200, world)
    expect(b.state).toBe('talk')
  })

  it('bỏ qua talk khi đang rơi', () => {
    const b = new PetBehavior({ foot: { x: 900, y: 200 } }, {}, 0, sequence(0.99))
    b.tick(16, world)
    expect(b.state).toBe('fall')
    b.send({ type: 'talk' }, 20)
    expect(b.state).toBe('fall')
  })

  it('ngủ khi người dùng rảnh, thức khi quay lại', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0.99))
    b.send({ type: 'userIdle' }, 100)
    expect(b.state).toBe('sleep')
    expect(b.nextTickDelay(100)).toBe(Infinity)
    run(b, 116, 60_000)
    expect(b.state).toBe('sleep')
    b.send({ type: 'userActive' }, 60_000)
    expect(b.state).toBe('idle')
  })

  it('không ngủ khi đang bị kéo', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0.99))
    b.send({ type: 'dragStart' }, 0)
    b.send({ type: 'userIdle' }, 10)
    expect(b.state).toBe('drag')
  })

  it('kéo khi đang ngủ thì thức dậy', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0.99))
    b.send({ type: 'userIdle' }, 0)
    b.send({ type: 'dragStart' }, 10)
    expect(b.state).toBe('drag')
  })

  it('giới hạn bước thời gian để không "dịch chuyển tức thời" sau khi máy treo', () => {
    const b = new PetBehavior({ foot: { x: 900, y: 0 } }, {}, 0, sequence(0.99))
    b.tick(10_000, world)
    expect(b.foot.y).toBeLessThan(10)
  })

  it('hold: dừng đi ngay và không đi tiếp cho tới khi thả', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0, 0.1, 0.9, 0, 0.1, 0.9, 0))
    b.tick(2500, world)
    expect(b.state).toBe('walk')
    b.send({ type: 'hold', held: true }, 2600)
    expect(b.state).toBe('idle')
    run(b, 2616, 30_000)
    expect(b.state).toBe('idle')
    b.send({ type: 'hold', held: false }, 30_000)
    run(b, 30_016, 40_000)
    expect(b.foot.x).not.toBe(onFloor.foot.x)
  })

  it('báo stateChanged đúng thứ tự', () => {
    const b = new PetBehavior(onFloor, {}, 0, sequence(0.99))
    expect(b.send({ type: 'dragStart' }, 0)).toEqual([{ type: 'stateChanged', from: 'idle', to: 'drag' }])
    expect(b.send({ type: 'dragEnd' }, 10)).toEqual([{ type: 'stateChanged', from: 'drag', to: 'fall' }])
  })
})

describe('PetBehavior talk', () => {
  it('nói theo thời lượng được truyền vào', () => {
    const b = new PetBehavior({ foot: { x: 900, y: 1000 } }, { talkDurationMs: 1000 }, 0, () => 0.99)
    b.send({ type: 'talk', durationMs: 5000 }, 0)
    b.tick(4000, { minX: 100, maxX: 1800, floorY: 1000, minY: 0 })
    expect(b.state).toBe('talk')
    b.tick(5000, { minX: 100, maxX: 1800, floorY: 1000, minY: 0 })
    expect(b.state).toBe('idle')
  })

  it('nói khi đang ngủ thì thức dậy để nói', () => {
    const b = new PetBehavior({ foot: { x: 900, y: 1000 } }, {}, 0, () => 0.99)
    b.send({ type: 'userIdle' }, 0)
    b.send({ type: 'talk' }, 10)
    expect(b.state).toBe('talk')
  })
})

describe('PetBehavior quiet', () => {
  it('ngừng nói sớm thì về idle ngay, không phát talkStarted', () => {
    const b = new PetBehavior({ foot: { x: 900, y: 1000 } }, {}, 0, () => 0.99)
    b.send({ type: 'talk', durationMs: 60_000 }, 0)
    const effects = b.send({ type: 'quiet' }, 100)
    expect(b.state).toBe('idle')
    expect(effects).toEqual([{ type: 'stateChanged', from: 'talk', to: 'idle' }])
  })

  it('quiet khi không nói thì không làm gì', () => {
    const b = new PetBehavior({ foot: { x: 900, y: 1000 } }, {}, 0, () => 0.99)
    b.send({ type: 'dragStart' }, 0)
    expect(b.send({ type: 'quiet' }, 10)).toEqual([])
    expect(b.state).toBe('drag')
  })
})

describe('PetBehavior minY', () => {
  it('ở phía trên vùng làm việc thì được đưa vào trong rồi rơi xuống sàn', () => {
    const w = { minX: 100, maxX: 1800, floorY: 1000, minY: 200 }
    const b = new PetBehavior({ foot: { x: 900, y: -500 } }, {}, 0, () => 0.99)
    b.tick(16, w)
    expect(b.foot.y).toBeGreaterThanOrEqual(200)
    for (let t = 32; t < 3000; t += 16) b.tick(t, w)
    expect(b.foot.y).toBe(1000)
  })
})
