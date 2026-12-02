// Gọi Win32 API qua koffi (FFI, không cần build native module).
// Tách riêng ở đây: nếu koffi không nạp được (máy lạ, hệ điều hành khác) thì các tính năng phụ
// thuộc native chỉ tắt đi, app vẫn chạy bình thường.
import koffi from 'koffi'

/** Hình chữ nhật toạ độ vật lý (pixel thật), như Win32 trả về. */
export interface PhysicalRect {
  x: number
  y: number
  width: number
  height: number
}

export interface ForegroundWindowInfo {
  className: string
  pid: number
  rect: PhysicalRect
  /** Màn hình chứa cửa sổ (toàn bộ màn hình, kể cả vùng taskbar). */
  monitor: PhysicalRect
  visible: boolean
  minimized: boolean
  /** Đang phóng to (maximize). Trên màn hình không có taskbar, cửa sổ phóng to cũng phủ kín màn hình. */
  maximized: boolean
}

export interface Win32 {
  foregroundWindow(): ForegroundWindowInfo | null
}

const MONITOR_DEFAULTTONEAREST = 2

interface Rect32 {
  left: number
  top: number
  right: number
  bottom: number
}

function toRect(r: Rect32): PhysicalRect {
  return { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top }
}

let cached: Win32 | null | undefined

/** Nạp Win32 API. Trả về null nếu không có (không phải Windows, hoặc koffi lỗi). */
export function loadWin32(): Win32 | null {
  if (cached !== undefined) return cached
  cached = null
  if (process.platform !== 'win32') return null
  try {
    const user32 = koffi.load('user32.dll')
    const HANDLE = koffi.pointer('HANDLE', koffi.opaque())
    koffi.alias('HWND', HANDLE)
    koffi.alias('HMONITOR', HANDLE)
    const RECT = koffi.struct('RECT', { left: 'long', top: 'long', right: 'long', bottom: 'long' })
    const MONITORINFO = koffi.struct('MONITORINFO', {
      cbSize: 'uint32',
      rcMonitor: RECT,
      rcWork: RECT,
      dwFlags: 'uint32'
    })

    const GetForegroundWindow = user32.func('HWND __stdcall GetForegroundWindow()')
    const GetWindowRect = user32.func('bool __stdcall GetWindowRect(HWND hWnd, _Out_ RECT *lpRect)')
    const GetClassNameW = user32.func('int __stdcall GetClassNameW(HWND hWnd, _Out_ uint16_t *lpClassName, int nMaxCount)')
    const GetWindowThreadProcessId = user32.func('uint32 __stdcall GetWindowThreadProcessId(HWND hWnd, _Out_ uint32 *lpdwProcessId)')
    const IsWindowVisible = user32.func('bool __stdcall IsWindowVisible(HWND hWnd)')
    const IsIconic = user32.func('bool __stdcall IsIconic(HWND hWnd)')
    const IsZoomed = user32.func('bool __stdcall IsZoomed(HWND hWnd)')
    const MonitorFromWindow = user32.func('HMONITOR __stdcall MonitorFromWindow(HWND hwnd, uint32 dwFlags)')
    const GetMonitorInfoW = user32.func('bool __stdcall GetMonitorInfoW(HMONITOR hMonitor, _Inout_ MONITORINFO *lpmi)')
    const monitorInfoSize = koffi.sizeof(MONITORINFO)

    cached = {
      foregroundWindow(): ForegroundWindowInfo | null {
        const hwnd: unknown = GetForegroundWindow()
        if (!hwnd) return null

        const rect = {} as Rect32
        if (!GetWindowRect(hwnd, rect)) return null

        const monitor: unknown = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST)
        if (!monitor) return null
        const info = { cbSize: monitorInfoSize } as { cbSize: number; rcMonitor: Rect32 }
        if (!GetMonitorInfoW(monitor, info)) return null

        const nameBuf = Buffer.alloc(512)
        const nameLength = GetClassNameW(hwnd, nameBuf, 256) as number
        const className = nameBuf.toString('utf16le', 0, Math.max(0, nameLength) * 2)

        const pidOut: [number | null] = [null]
        GetWindowThreadProcessId(hwnd, pidOut)

        return {
          className,
          pid: pidOut[0] ?? 0,
          rect: toRect(rect),
          monitor: toRect(info.rcMonitor),
          visible: Boolean(IsWindowVisible(hwnd)),
          minimized: Boolean(IsIconic(hwnd)),
          maximized: Boolean(IsZoomed(hwnd))
        }
      }
    }
  } catch (err) {
    console.warn('[win32] Không nạp được Win32 API qua koffi, tắt các tính năng native.', err)
    cached = null
  }
  return cached
}
