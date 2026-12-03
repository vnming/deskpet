import { describe, expect, it } from 'vitest'
import { estimateBackground, hasBackground, removeBackground, type Rgb } from '../src/shared/removeBackground'

/** Ảnh RGBA từ bản vẽ ký tự: '.' = nền, 'X' = nhân vật, 'o' = chi tiết cùng màu nền nằm trong nhân vật, ' ' = trong suốt. */
function image(rows: string[], bg: Rgb = { r: 250, g: 250, b: 250 }, fg: Rgb = { r: 200, g: 80, b: 40 }) {
  const height = rows.length
  const width = rows[0]!.length
  const data = new Uint8ClampedArray(width * height * 4)
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const i = (y * width + x) * 4
      const c = ch === 'X' ? fg : bg
      data[i] = c.r
      data[i + 1] = c.g
      data[i + 2] = c.b
      data[i + 3] = ch === ' ' ? 0 : 255
    })
  )
  const alpha = (x: number, y: number): number => data[(y * width + x) * 4 + 3]!
  return { data, width, height, alpha }
}

const SHAPE = [
  '.......', //
  '.XXXXX.',
  '.XoooX.',
  '.XXXXX.',
  '.......'
]

describe('removeBackground', () => {
  it('ước lượng màu nền từ viền', () => {
    const img = image(SHAPE)
    expect(estimateBackground(img.data, img.width, img.height)).toEqual({ r: 250, g: 250, b: 250 })
  })

  it('ảnh đã trong suốt thì không có nền để bỏ', () => {
    const img = image(['     ', ' XXX ', '     '])
    expect(hasBackground(img.data, img.width, img.height)).toBe(false)
    expect(removeBackground(img.data, img.width, img.height, { tolerance: 24, mode: 'connected', feather: false })).toBe(0)
  })

  it('connected: xoá nền nối với mép, giữ chi tiết cùng màu nằm bên trong', () => {
    const img = image(SHAPE)
    const count = removeBackground(img.data, img.width, img.height, { tolerance: 10, mode: 'connected', feather: false })
    expect(count).toBe(7 * 5 - 15)
    expect(img.alpha(0, 0)).toBe(0)
    expect(img.alpha(1, 1)).toBe(255)
    expect(img.alpha(3, 2)).toBe(255) // 'o' bị bao kín nên giữ lại
  })

  it('global: xoá cả vùng nền bị bao kín', () => {
    const img = image(SHAPE)
    removeBackground(img.data, img.width, img.height, { tolerance: 10, mode: 'global', feather: false })
    expect(img.alpha(3, 2)).toBe(0)
    expect(img.alpha(1, 1)).toBe(255)
  })

  it('tolerance: màu nền hơi lệch (nhiễu nén) vẫn bị xoá, màu nhân vật thì không', () => {
    const img = image(SHAPE)
    img.data[0] = 240 // điểm (0,0) lệch 10 đơn vị
    removeBackground(img.data, img.width, img.height, { tolerance: 10, mode: 'connected', feather: false })
    expect(img.alpha(0, 0)).toBe(0)
    expect(img.alpha(1, 1)).toBe(255)
  })

  it('tolerance 0 chỉ xoá đúng màu nền', () => {
    const img = image(SHAPE)
    img.data[0] = 249
    removeBackground(img.data, img.width, img.height, { tolerance: 0, mode: 'connected', feather: false })
    expect(img.alpha(0, 0)).toBe(255)
    expect(img.alpha(1, 0)).toBe(0)
  })

  it('feather: điểm viền gần giống nền thành bán trong suốt, điểm khác hẳn giữ nguyên', () => {
    const img = image(['....', '.XX.', '....'])
    const tolerance = 10 // ngưỡng = 16
    const i = (1 * 4 + 1) * 4
    img.data[i] = 226 // khoảng cách tới nền ≈ 24, nằm giữa ngưỡng và 2× ngưỡng
    img.data[i + 1] = 250
    img.data[i + 2] = 250
    removeBackground(img.data, img.width, img.height, { tolerance, mode: 'connected', feather: true })
    expect(img.alpha(1, 1)).toBeGreaterThan(0)
    expect(img.alpha(1, 1)).toBeLessThan(255)
    expect(img.alpha(2, 1)).toBe(255)
  })
})
