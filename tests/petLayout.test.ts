import { describe, expect, it } from 'vitest'
import { guessSheet, sheetBackgroundPosition, sheetBackgroundSize, sheetFpsFor, sheetFrameTransform } from '../src/shared/sprite'
import { boundsForFoot, clampFoot, defaultFoot, footFromBounds, frameSize, spriteSize, worldFor } from '../src/main/petLayout'

const base = {
  naturalWidth: 200,
  naturalHeight: 100,
  scale: 1,
  flipped: false,
  anchor: { x: 0.5, y: 1 }
}
const workArea = { x: 0, y: 0, width: 1920, height: 1040 }

describe('petLayout', () => {
  it('giữ tỉ lệ và làm tròn kích thước', () => {
    expect(spriteSize({ ...base, scale: 0.333 })).toEqual({ width: 67, height: 33 })
    expect(spriteSize({ ...base, scale: 0.001 })).toEqual({ width: 1, height: 1 })
  })

  it('đặt điểm neo đúng vị trí chân, toạ độ nguyên', () => {
    const bounds = boundsForFoot(base, { x: 500.4, y: 800.6 })
    expect(bounds).toEqual({ x: 400, y: 701, width: 200, height: 100 })
  })

  it('đổi kích thước mà chân vẫn đứng yên', () => {
    const foot = { x: 500, y: 800 }
    const big = boundsForFoot(base, foot, 2)
    expect(big).toEqual({ x: 300, y: 600, width: 400, height: 200 })
    expect(footFromBounds(base, big)).toEqual(foot)
  })

  it('lật ảnh thì điểm neo cũng lật', () => {
    const offCenter = { ...base, anchor: { x: 0.25, y: 1 } }
    expect(boundsForFoot(offCenter, { x: 500, y: 800 }).x).toBe(450)
    expect(boundsForFoot({ ...offCenter, flipped: true }, { x: 500, y: 800 }).x).toBe(350)
  })

  it('vị trí mặc định: đứng trên mép dưới workArea (taskbar), sát phải', () => {
    const foot = defaultFoot(base, workArea, 24)
    const bounds = boundsForFoot(base, foot)
    expect(bounds.y + bounds.height).toBe(1040)
    expect(bounds.x + bounds.width).toBe(1920 - 24)
  })

  it('kéo nhân vật vào trong workArea khi bị lọt ra ngoài', () => {
    expect(clampFoot(base, { x: -50, y: 5000 }, workArea)).toEqual({ x: 100, y: 1040 })
    expect(clampFoot(base, { x: 5000, y: 0 }, workArea)).toEqual({ x: 1820, y: 100 })
  })
})

describe('worldFor', () => {
  it('sàn là mép dưới workArea, biên trái/phải giữ cả cửa sổ trong màn hình', () => {
    // minY cho phép lòi 45% chiều cao ra ngoài mép trên: 100 × 0,55 = 55.
    const w = worldFor(base, workArea)
    expect(w).toMatchObject({ minX: 100, maxX: 1820, floorY: 1040 })
    expect(w.minY).toBeCloseTo(55)
  })

  it('điểm neo không nằm ở chân thì sàn dịch lên tương ứng', () => {
    expect(worldFor({ ...base, anchor: { x: 0.5, y: 0.5 } }, workArea).floorY).toBe(990)
  })

  it('nhân vật rộng hơn màn hình thì minX = maxX', () => {
    const w = worldFor({ ...base, scale: 20 }, workArea)
    expect(w.maxX).toBe(w.minX)
  })
})

describe('sprite sheet', () => {
  it('kích thước nhân vật là một khung hình, không phải cả ảnh', () => {
    const sheet = { ...base, naturalWidth: 800, naturalHeight: 200, sheet: { columns: 4, rows: 2, frameCount: 8, fps: 10 } }
    expect(frameSize(sheet)).toEqual({ width: 200, height: 100 })
    expect(spriteSize({ ...sheet, scale: 1.5 })).toEqual({ width: 300, height: 150 })
    expect(frameSize({ ...base, sheet: null })).toEqual({ width: 200, height: 100 })
  })
})

describe('sprite sheet helpers', () => {
  it('vị trí khung hình theo lưới', () => {
    const sheet = { columns: 4, rows: 2, frameCount: 8, fps: 10 }
    expect(sheetBackgroundPosition(sheet, 0)).toBe('0% 0%')
    expect(sheetBackgroundPosition(sheet, 3)).toBe('100% 0%')
    expect(sheetBackgroundPosition(sheet, 5)).toBe(`${(1 / 3) * 100}% 100%`)
    expect(sheetBackgroundSize(sheet)).toBe('400% 200%')
    expect(sheetBackgroundPosition({ columns: 1, rows: 1, frameCount: 1, fps: 1 }, 0)).toBe('0% 0%')
  })

  it('đoán cấu hình từ kích thước ảnh', () => {
    expect(guessSheet(512, 128)).toEqual({ columns: 4, rows: 1, frameCount: 4, fps: 8 })
    expect(guessSheet(64, 192)).toEqual({ columns: 1, rows: 3, frameCount: 3, fps: 8 })
  })
})

describe('sheetFrameTransform', () => {
  it('dịch ảnh để khung hình nằm vào khung hiển thị', () => {
    const sheet = { columns: 4, rows: 2, frameCount: 8, fps: 10 }
    expect(sheetFrameTransform(sheet, 0)).toBe('translate(0%, 0%)')
    expect(sheetFrameTransform(sheet, 6)).toBe('translate(-50%, -50%)')
  })
})

describe('sheetFpsFor', () => {
  it('đứng yên chạy chậm (tối đa 4), chuyển động chạy đủ, ngủ thì dừng', () => {
    expect(sheetFpsFor(12, 'idle')).toBe(4)
    expect(sheetFpsFor(4, 'idle')).toBe(2)
    expect(sheetFpsFor(1, 'idle')).toBe(1)
    expect(sheetFpsFor(12, 'walk')).toBe(12)
    expect(sheetFpsFor(12, 'sleep')).toBe(0)
  })
})
