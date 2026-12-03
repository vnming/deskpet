import { describe, expect, it } from 'vitest'
import {
  addColor,
  estimateBackground,
  estimateBackgrounds,
  hasBackground,
  removeBackground,
  type RemoveBackgroundOptions,
  type Rgb
} from '../src/shared/removeBackground'

const BG: Rgb = { r: 250, g: 250, b: 250 }
const FG: Rgb = { r: 200, g: 80, b: 40 }

/** Ảnh RGBA từ bản vẽ ký tự: '.' = nền, 'X' = nhân vật, 'o' = chi tiết cùng màu nền trong nhân vật, ' ' = trong suốt, 'g' = nền thứ hai. */
function image(rows: string[], palette: Record<string, Rgb> = {}) {
  const colors: Record<string, Rgb> = { '.': BG, o: BG, X: FG, g: { r: 120, g: 200, b: 255 }, ...palette }
  const height = rows.length
  const width = rows[0]!.length
  const data = new Uint8ClampedArray(width * height * 4)
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const i = (y * width + x) * 4
      const c = colors[ch] ?? BG
      data[i] = c.r
      data[i + 1] = c.g
      data[i + 2] = c.b
      data[i + 3] = ch === ' ' ? 0 : 255
    })
  )
  const alpha = (x: number, y: number): number => data[(y * width + x) * 4 + 3]!
  const set = (x: number, y: number, c: Rgb): void => {
    const i = (y * width + x) * 4
    data[i] = c.r
    data[i + 1] = c.g
    data[i + 2] = c.b
  }
  return { data, width, height, alpha, set }
}

const HARD: RemoveBackgroundOptions = { tolerance: 10, mode: 'connected', feather: false, despill: false, shrink: 0, despeckle: false }

const SHAPE = [
  '.......', //
  '.XXXXX.',
  '.XoooX.',
  '.XXXXX.',
  '.......'
]

describe('đoán màu nền', () => {
  it('một màu nền từ viền', () => {
    const img = image(SHAPE)
    expect(estimateBackground(img.data, img.width, img.height)).toEqual(BG)
  })

  it('nền hai tông: nhận cả hai màu', () => {
    const img = image(['....gggg', '.XX.gggg', '.XX.gggg', '....gggg'])
    const colors = estimateBackgrounds(img.data, img.width, img.height)
    expect(colors).toHaveLength(2)
  })

  it('ảnh đã trong suốt thì không có nền', () => {
    const img = image(['     ', ' XXX ', '     '])
    expect(hasBackground(img.data, img.width, img.height)).toBe(false)
    expect(removeBackground(img.data, img.width, img.height, HARD)).toBe(0)
  })

  it('addColor bỏ qua màu gần trùng', () => {
    expect(addColor([BG], { r: 249, g: 250, b: 250 })).toHaveLength(1)
    expect(addColor([BG], FG)).toHaveLength(2)
  })
})

describe('removeBackground', () => {
  it('connected: xoá nền nối với mép, giữ chi tiết cùng màu nằm bên trong', () => {
    const img = image(SHAPE)
    const count = removeBackground(img.data, img.width, img.height, HARD)
    expect(count).toBe(7 * 5 - 15)
    expect(img.alpha(0, 0)).toBe(0)
    expect(img.alpha(1, 1)).toBe(255)
    expect(img.alpha(3, 2)).toBe(255)
  })

  it('global: xoá cả vùng nền bị bao kín', () => {
    const img = image(SHAPE)
    removeBackground(img.data, img.width, img.height, { ...HARD, mode: 'global' })
    expect(img.alpha(3, 2)).toBe(0)
    expect(img.alpha(1, 1)).toBe(255)
  })

  it('nền hai tông được bỏ hết khi truyền cả hai màu', () => {
    const img = image(['....gggg', '.XX.gggg', '.XX.gggg', '....gggg'])
    removeBackground(img.data, img.width, img.height, HARD, estimateBackgrounds(img.data, img.width, img.height))
    expect(img.alpha(0, 0)).toBe(0)
    expect(img.alpha(7, 3)).toBe(0)
    expect(img.alpha(1, 1)).toBe(255)
  })

  it('nền gradient: loang theo độ chuyển màu tới cuối dải, không ăn vào nhân vật', () => {
    // Nền đi từ trắng sang xám dần theo cột, vượt xa ngưỡng so với màu nền gốc ở mép trái.
    const rows = ['.'.repeat(12), '..XX' + '.'.repeat(8), '.'.repeat(12)]
    const img = image(rows)
    for (let y = 0; y < 3; y++) for (let x = 0; x < 12; x++) if (!(y === 1 && (x === 2 || x === 3))) img.set(x, y, { r: 250 - x * 5, g: 250 - x * 5, b: 250 - x * 5 })
    removeBackground(img.data, img.width, img.height, HARD, [BG])
    expect(img.alpha(11, 0)).toBe(0)
    expect(img.alpha(2, 1)).toBe(255)
  })

  it('tolerance 0 chỉ xoá đúng màu nền', () => {
    const img = image(SHAPE)
    img.set(0, 0, { r: 240, g: 250, b: 250 })
    removeBackground(img.data, img.width, img.height, { ...HARD, tolerance: 0 }, [BG])
    expect(img.alpha(0, 0)).toBe(255)
    expect(img.alpha(1, 0)).toBe(0)
  })

  it('despeckle: xoá đốm nhỏ lẻ loi, giữ phần chính', () => {
    const rows = ['.'.repeat(40), ...Array.from({ length: 38 }, (_, y) => (y === 3 ? '..X' + '.'.repeat(37) : '.'.repeat(10) + 'X'.repeat(20) + '.'.repeat(10))), '.'.repeat(40)]
    const img = image(rows)
    removeBackground(img.data, img.width, img.height, { ...HARD, mode: 'global', despeckle: true })
    expect(img.alpha(2, 4)).toBe(0)
    expect(img.alpha(15, 10)).toBe(255)
  })

  it('shrink: thu viền 1 px', () => {
    const img = image(['.....', '.XXX.', '.XXX.', '.XXX.', '.....'])
    removeBackground(img.data, img.width, img.height, { ...HARD, shrink: 1 })
    expect(img.alpha(1, 1)).toBe(0)
    expect(img.alpha(2, 2)).toBe(255)
  })

  it('mép khử răng cưa pha màu nền (quầng): thành bán trong suốt, màu trả về màu nhân vật', () => {
    // m = 50% nhân vật + 50% nền, bao quanh khối nhân vật 3×3.
    const mix: Rgb = { r: (FG.r + BG.r) / 2, g: (FG.g + BG.g) / 2, b: (FG.b + BG.b) / 2 }
    const rows = ['.........', '.........', '..mmmmm..', '..mXXXm..', '..mXXXm..', '..mXXXm..', '..mmmmm..', '.........', '.........']
    const img = image(rows, { m: mix })
    removeBackground(img.data, img.width, img.height, { ...HARD, feather: true, despill: true }, [BG])
    const i = (3 * 9 + 2) * 4
    expect(img.alpha(2, 3)).toBeGreaterThan(100)
    expect(img.alpha(2, 3)).toBeLessThan(155)
    expect(Math.abs(img.data[i]! - FG.r)).toBeLessThanOrEqual(3)
    expect(Math.abs(img.data[i + 1]! - FG.g)).toBeLessThanOrEqual(3)
    expect(img.alpha(4, 4)).toBe(255)
    expect(img.alpha(0, 0)).toBe(0)
  })

  it('viền đậm của nhân vật (khác hẳn nền) giữ nguyên độ đục', () => {
    const rows = ['.......', '.ooooo.', '.oXXXo.', '.oXXXo.', '.oXXXo.', '.ooooo.', '.......']
    const img = image(rows, { o: { r: 40, g: 30, b: 35 } })
    removeBackground(img.data, img.width, img.height, { ...HARD, feather: true, despill: true }, [BG])
    expect(img.alpha(1, 1)).toBe(255)
    expect(img.alpha(3, 3)).toBe(255)
  })
})
