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

/** Một cửa sổ ứng dụng đang hiện (đã lọc), dùng để tính gờ cho nhân vật đứng. */
export interface TopLevelWindow {
  /** Địa chỉ HWND dạng chuỗi: ổn định suốt đời cửa sổ. */
  id: string
  /** Khung nhìn thấy được (không tính viền vô hình để kéo dãn), toạ độ vật lý. */
  rect: PhysicalRect
}

export interface Win32 {
  foregroundWindow(): ForegroundWindowInfo | null
  /** Các cửa sổ ứng dụng đang hiện, theo z-order từ trên xuống. */
  topLevelWindows(): TopLevelWindow[]
}

const GWL_EXSTYLE = -20
const WS_EX_TRANSPARENT = 0x20
const WS_EX_TOOLWINDOW = 0x80
const WS_EX_NOACTIVATE = 0x08000000
const DWMWA_EXTENDED_FRAME_BOUNDS = 9
const DWMWA_CLOAKED = 14
/** Cửa sổ của desktop/taskbar: không phải cửa sổ ứng dụng. */
const SHELL_CLASSES = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd'])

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

    const EnumWindowsProc = koffi.proto('bool __stdcall EnumWindowsProc(HWND hwnd, intptr_t lParam)')
    const EnumWindows = user32.func('EnumWindows', 'bool', [koffi.pointer(EnumWindowsProc), 'intptr_t'])
    const GetWindowLongPtrW = user32.func('intptr_t __stdcall GetWindowLongPtrW(HWND hWnd, int nIndex)')
    const GetWindowTextLengthW = user32.func('int __stdcall GetWindowTextLengthW(HWND hWnd)')
    const dwmapi = koffi.load('dwmapi.dll')
    const DwmGetBounds = dwmapi.func('DwmGetWindowAttribute', 'long', ['HWND', 'uint32', koffi.out(koffi.pointer(RECT)), 'uint32'])
    const DwmGetCloaked = dwmapi.func('DwmGetWindowAttribute', 'long', ['HWND', 'uint32', koffi.out(koffi.pointer('uint32')), 'uint32'])
    const rectSize = koffi.sizeof(RECT)

    const classNameOf = (hwnd: unknown): string => {
      const buf = Buffer.alloc(512)
      const length = GetClassNameW(hwnd, buf, 256) as number
      return buf.toString('utf16le', 0, Math.max(0, length) * 2)
    }
    const pidOf = (hwnd: unknown): number => {
      const out: [number | null] = [null]
      GetWindowThreadProcessId(hwnd, out)
      return out[0] ?? 0
    }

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
      },

      topLevelWindows(): TopLevelWindow[] {
        const handles: unknown[] = []
        // Callback chỉ gom handle; mọi lời gọi khác làm sau khi EnumWindows trả về.
        EnumWindows((hwnd: unknown) => {
          handles.push(hwnd)
          return true
        }, 0)

        const result: TopLevelWindow[] = []
        for (const hwnd of handles) {
          if (!IsWindowVisible(hwnd) || IsIconic(hwnd)) continue
          const exStyle = Number(GetWindowLongPtrW(hwnd, GWL_EXSTYLE))
          // Bỏ cửa sổ công cụ, overlay không nhận focus/click-through (gồm cả cửa sổ nhân vật).
          if (exStyle & (WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | WS_EX_TRANSPARENT)) continue
          if ((GetWindowTextLengthW(hwnd) as number) === 0) continue
          // Cửa sổ "ẩn" của Windows (màn hình ảo khác, ứng dụng UWP đang nền).
          const cloaked: [number | null] = [null]
          if (DwmGetCloaked(hwnd, DWMWA_CLOAKED, cloaked, 4) === 0 && cloaked[0]) continue
          if (SHELL_CLASSES.has(classNameOf(hwnd))) continue
          if (pidOf(hwnd) === process.pid) continue

          const rect = {} as Rect32
          if (DwmGetBounds(hwnd, DWMWA_EXTENDED_FRAME_BOUNDS, rect, rectSize) !== 0 && !GetWindowRect(hwnd, rect)) continue
          const r = toRect(rect)
          if (r.width < 120 || r.height < 60) continue
          result.push({ id: String(koffi.address(hwnd)), rect: r })
        }
        return result
      }
    }
  } catch (err) {
    console.warn('[win32] Không nạp được Win32 API qua koffi, tắt các tính năng native.', err)
    cached = null
  }
  return cached
}
