import { describe, expect, it } from 'vitest'
import { isFullscreenWindow } from '../src/main/fullscreen'
import type { ForegroundWindowInfo } from '../src/main/native/win32'

const monitor = { x: 0, y: 0, width: 1920, height: 1080 }

function info(overrides: Partial<ForegroundWindowInfo> = {}): ForegroundWindowInfo {
  return {
    className: 'Chrome_WidgetWin_1',
    pid: 1234,
    rect: { ...monitor },
    monitor,
    visible: true,
    minimized: false,
    maximized: false,
    ...overrides
  }
}

describe('isFullscreenWindow', () => {
  it('cửa sổ phủ kín màn hình (kể cả vùng taskbar) là toàn màn hình', () => {
    expect(isFullscreenWindow(info(), 1)).toBe(true)
    // Game/video thường lấn ra ngoài vài pixel.
    expect(isFullscreenWindow(info({ rect: { x: -8, y: -8, width: 1936, height: 1096 } }), 1)).toBe(true)
  })

  it('cửa sổ phóng to (chỉ phủ vùng làm việc) không tính', () => {
    expect(isFullscreenWindow(info({ rect: { x: 0, y: 0, width: 1920, height: 1040 } }), 1)).toBe(false)
  })

  it('bỏ qua desktop, taskbar, cửa sổ ẩn/thu nhỏ và cửa sổ của chính app', () => {
    expect(isFullscreenWindow(info({ className: 'Progman' }), 1)).toBe(false)
    expect(isFullscreenWindow(info({ className: 'WorkerW' }), 1)).toBe(false)
    expect(isFullscreenWindow(info({ visible: false }), 1)).toBe(false)
    expect(isFullscreenWindow(info({ minimized: true }), 1)).toBe(false)
    expect(isFullscreenWindow(info({ pid: 42 }), 42)).toBe(false)
  })

  it('cửa sổ phóng to trên màn hình không có taskbar không tính (dù phủ kín màn hình)', () => {
    const second = { x: 1920, y: 115, width: 1920, height: 1080 }
    const maximized = info({ monitor: second, rect: { x: 1911, y: 106, width: 1938, height: 1098 }, maximized: true })
    expect(isFullscreenWindow(maximized, 1)).toBe(false)
  })

  it('màn hình thứ hai (toạ độ khác gốc)', () => {
    const second = { x: 1920, y: 0, width: 2400, height: 1350 }
    expect(isFullscreenWindow(info({ monitor: second, rect: { ...second } }), 1)).toBe(true)
    expect(isFullscreenWindow(info({ monitor: second, rect: { ...monitor } }), 1)).toBe(false)
  })
})
