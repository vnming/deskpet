// Chạy liên tục: nhanh gấp 3, gần như không nghỉ, tới mép thì quay đầu.
import { describe, expect, it } from 'vitest'
import { PetBehavior, RUN_SPEED_FACTOR, type World } from '../src/main/behavior/PetBehavior'

const world: World = { minX: 100, maxX: 1800, floorY: 1000, minY: 0 }

describe('chạy liên tục', () => {
  it('chạy nhanh gấp RUN_SPEED_FACTOR lần, giữ hướng tới mép rồi quay đầu', () => {
    const b = new PetBehavior({ foot: { x: 900, y: 1000 } }, { running: true, walkSpeed: 60 }, 0, () => 0)
    b.tick(2500, world) // hết lượt đứng đầu tiên
    expect(b.state).toBe('walk')
    expect(b.facing).toBe(1)
    b.tick(2516, world)
    b.tick(2532, world)
    expect(b.foot.x).toBeCloseTo(900 + 60 * RUN_SPEED_FACTOR * 0.032, 1)

    let turned = false
    for (let t = 2548; t < 2500 + 15_000; t += 16) {
      b.tick(t, world)
      if (b.facing === -1) turned = true
    }
    expect(turned).toBe(true)
    expect(b.foot.x).toBeGreaterThanOrEqual(100)
    expect(b.foot.x).toBeLessThanOrEqual(1800)
  })

  it('gần như không đứng nghỉ: phần lớn thời gian đang chạy', () => {
    const b = new PetBehavior({ foot: { x: 900, y: 1000 } }, { running: true }, 0, () => 0)
    let walking = 0
    let total = 0
    for (let t = 2500; t < 2500 + 60_000; t += 16) {
      b.tick(t, world)
      total++
      if (b.state === 'walk') walking++
    }
    expect(walking / total).toBeGreaterThan(0.95)
  })

  it('tắt đi lang thang thì không chạy', () => {
    const b = new PetBehavior({ foot: { x: 900, y: 1000 } }, { running: true, wanderEnabled: false }, 0, () => 0)
    for (let t = 0; t < 20_000; t += 16) b.tick(t, world)
    expect(b.state).toBe('idle')
    expect(b.foot.x).toBe(900)
  })

  it('có lối xuyên mép thì chạy vòng mãi theo một hướng', () => {
    // Một màn hình giả lập lối xuyên sang chính mép trái của nó.
    const wrapWorld: World = { ...world, exits: { right: { x: 100, floorY: 1000, walk: false, wrap: true } } }
    const b = new PetBehavior({ foot: { x: 900, y: 1000 } }, { running: true }, 0, () => 0)
    for (let t = 2500; t < 2500 + 30_000; t += 16) {
      b.tick(t, wrapWorld)
      expect(b.facing).toBe(1)
    }
  })
})
