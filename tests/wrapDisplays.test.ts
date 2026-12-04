// Đi xuyên mép ngoài cùng: tận cùng bên phải màn phải <-> tận cùng bên trái màn trái.
import { describe, expect, it } from 'vitest'
import { PetBehavior, type World } from '../src/main/behavior/PetBehavior'
import { exitsFor, worldFor, type Rect } from '../src/main/petLayout'

const profile = { naturalWidth: 100, naturalHeight: 100, scale: 1, flipped: false, anchor: { x: 0.5, y: 1 }, sheet: null }
const A: Rect = { x: 0, y: 0, width: 1920, height: 1040 }
const B: Rect = { x: 1920, y: 0, width: 1920, height: 1040 }

describe('exitsFor wrap', () => {
  it('màn phải có lối xuyên sang tận cùng bên trái màn trái, và ngược lại', () => {
    expect(exitsFor(profile, B, [A, B], 1, true).right).toEqual({
      x: worldFor(profile, A).minX,
      floorY: worldFor(profile, A).floorY,
      walk: false,
      wrap: true
    })
    expect(exitsFor(profile, A, [A, B], 1, true).left).toEqual({
      x: worldFor(profile, B).maxX,
      floorY: worldFor(profile, B).floorY,
      walk: false,
      wrap: true
    })
    // Mép nối giữa hai màn vẫn là lối đi bình thường.
    expect(exitsFor(profile, A, [A, B], 1, true).right).toMatchObject({ walk: true })
    expect(exitsFor(profile, A, [A, B], 1, true).right?.wrap).toBeUndefined()
  })

  it('tắt tuỳ chọn: không có lối xuyên', () => {
    expect(exitsFor(profile, B, [A, B]).right).toBeUndefined()
    expect(exitsFor(profile, A, [A])).toEqual({})
  })

  it('chỉ có 1 màn hình: xuyên sang mép đối diện của chính nó', () => {
    const { minX, maxX, floorY } = worldFor(profile, A)
    expect(exitsFor(profile, A, [A], 1, true)).toEqual({
      right: { x: minX, floorY, walk: false, wrap: true },
      left: { x: maxX, floorY, walk: false, wrap: true }
    })
  })

  it('ba màn hình: màn giữa không có lối xuyên', () => {
    const C: Rect = { x: 3840, y: 0, width: 1920, height: 1040 }
    const mid = exitsFor(profile, B, [A, B, C], 1, true)
    expect(mid.left?.wrap).toBeUndefined()
    expect(mid.right?.wrap).toBeUndefined()
    expect(exitsFor(profile, C, [A, B, C], 1, true).right).toMatchObject({ wrap: true, x: worldFor(profile, A).minX })
  })

  it('màn trái thấp hơn: xuất hiện trên sàn của màn trái', () => {
    const lowLeft: Rect = { x: -2560, y: 0, width: 2560, height: 1400 }
    expect(exitsFor(profile, A, [lowLeft, A], 1, true).right).toMatchObject({ wrap: true, floorY: 1400 })
  })
})

describe('PetBehavior wrap', () => {
  function world(x: number): World {
    const areas = [A, B]
    const area = x < B.x ? A : B
    return { ...worldFor(profile, area), exits: exitsFor(profile, area, areas, 1, true) }
  }

  it('đi tới tận cùng bên phải màn phải thì hiện ra ở tận cùng bên trái màn trái, đi tiếp', () => {
    let i = 0
    // idle → đi → hướng phải → quãng tối đa → sau đó đứng yên.
    const values = [0, 0.1, 0.9, 1]
    const right = worldFor(profile, B).maxX
    const b = new PetBehavior({ foot: { x: right - 20, y: 1040 } }, { walkSpeed: 200, walkMaxDistance: 600 }, 0, () => values[i++] ?? 0.99)
    let wrapped = false
    for (let t = 2500; t < 8000; t += 16) {
      const before = b.foot.x
      b.tick(t, world(b.foot.x))
      if (b.foot.x < before - 1000) wrapped = true
      expect(b.foot.y).toBe(1040)
    }
    expect(wrapped).toBe(true)
    expect(b.foot.x).toBeGreaterThan(worldFor(profile, A).minX + 100) // đi tiếp sang phải trên màn trái
    expect(b.foot.x).toBeLessThan(B.x)
    expect(b.state).toBe('idle')
  })

  it('ngược lại: đi sang trái ở màn trái thì hiện ra ở tận cùng bên phải màn phải', () => {
    let i = 0
    const values = [0, 0.1, 0.1, 1]
    const left = worldFor(profile, A).minX
    const b = new PetBehavior({ foot: { x: left + 20, y: 1040 } }, { walkSpeed: 200, walkMaxDistance: 600 }, 0, () => values[i++] ?? 0.99)
    for (let t = 2500; t < 8000; t += 16) b.tick(t, world(b.foot.x))
    expect(b.foot.x).toBeGreaterThan(B.x)
    expect(b.foot.x).toBeLessThan(worldFor(profile, B).maxX - 100)
  })
})

describe('một màn hình', () => {
  const { minX, maxX } = worldFor(profile, A)
  const world: World = { ...worldFor(profile, A), exits: exitsFor(profile, A, [A], 1, true) }

  it.each([
    { facing: 1 as const, from: maxX - 20, side: 'trái' },
    { facing: -1 as const, from: minX + 20, side: 'phải' }
  ])('chạy tới mép thì hiện ra ở bên $side, giữ hướng', ({ facing, from }) => {
    const b = new PetBehavior({ foot: { x: from, y: 1040 }, facing }, { walkSpeed: 100, running: true }, 0, () => 0.5)
    for (let t = 5000; t < 6000; t += 16) b.tick(t, world)
    expect(Math.abs(b.foot.x - from)).toBeGreaterThan(1500)
    expect(b.foot.y).toBe(1040)
    expect(b.facing).toBe(facing)
  })
})

describe('bay và nhào lộn qua màn hình', () => {
  const areas = [A, B]
  function world(x: number): World {
    const area = x < B.x ? A : B
    return { ...worldFor(profile, area), exits: exitsFor(profile, area, areas, 1, true) }
  }

  it('bay tới tận cùng bên phải màn phải thì hiện ra ở tận cùng bên trái màn trái, vẫn trên cao', () => {
    const right = worldFor(profile, B).maxX
    const b = new PetBehavior({ foot: { x: right - 10, y: 1040 } }, { walkSpeed: 200 }, 0, () => 0)
    b.send({ type: 'trick', trick: 'fly' }, 0)
    let wrappedHigh = false
    for (let t = 0; t < 2000; t += 16) {
      b.tick(t, world(b.foot.x))
      if (b.foot.x < B.x && b.foot.y < 1000) wrappedHigh = true
    }
    expect(wrappedHigh).toBe(true)
    expect(b.state).toBe('fly')
  })

  it('bay qua mép nối giữa hai màn hình thay vì quay đầu', () => {
    const edge = worldFor(profile, A).maxX
    const b = new PetBehavior({ foot: { x: edge - 10, y: 1040 } }, { walkSpeed: 200 }, 0, () => 0)
    b.send({ type: 'trick', trick: 'fly' }, 0)
    for (let t = 0; t < 2000; t += 16) b.tick(t, world(b.foot.x))
    expect(b.foot.x).toBeGreaterThan(B.x)
    expect(b.facing).toBe(1)
  })

  it('đang chạy mà lộn vòng ở tận cùng bên phải thì đáp xuống bên màn trái', () => {
    const right = worldFor(profile, B).maxX
    const b = new PetBehavior({ foot: { x: right - 20, y: 1040 } }, { walkSpeed: 100, running: true }, 0, () => 0)
    b.send({ type: 'trick', trick: 'flip' }, 0)
    for (let t = 0; t < 1500; t += 16) {
      b.tick(t, world(b.foot.x))
      if (b.state !== 'flip' && t > 100) break
    }
    expect(b.foot.x).toBeLessThan(B.x)
    expect(b.foot.y).toBe(1040)
  })

  it('đang chạy thì thỉnh thoảng tự bay và tự lộn vòng giữa chừng', () => {
    let seed = 7
    const random = (): number => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    const b = new PetBehavior({ foot: { x: 900, y: 1040 } }, { running: true, flyChance: 0.1, flipChance: 0.1 }, 0, random)
    const seen = new Set<string>()
    for (let t = 0; t < 5 * 60_000; t += 16) {
      b.tick(t, world(b.foot.x))
      seen.add(b.state)
    }
    expect(seen).toContain('fly')
    expect(seen).toContain('flip')
    expect(seen).toContain('walk')
  })
})
