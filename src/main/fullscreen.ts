// Phát hiện ứng dụng toàn màn hình (game, video, trình chiếu) để tự ẩn nhân vật trên màn hình đó.
// Quy tắc thuần (isFullscreenWindow) tách khỏi phần gọi Win32 để unit test được.
import type { ForegroundWindowInfo, PhysicalRect, Win32 } from './native/win32'

/** Cửa sổ của desktop/taskbar: phủ kín màn hình nhưng không phải "ứng dụng toàn màn hình". */
const SHELL_CLASSES = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd'])

const POLL_MS = 1500

/** Cửa sổ đang ở trên cùng có phải ứng dụng toàn màn hình không. */
export function isFullscreenWindow(info: ForegroundWindowInfo, ownPid: number): boolean {
  if (!info.visible || info.minimized) return false
  // Cửa sổ phóng to trên màn hình không có taskbar cũng phủ kín màn hình, nhưng không phải toàn màn hình.
  if (info.maximized) return false
  if (info.pid === ownPid) return false // cửa sổ của chính DeskPet
  if (SHELL_CLASSES.has(info.className)) return false
  const r = info.rect
  const m = info.monitor
  // Phủ kín cả màn hình (kể cả vùng taskbar). Cửa sổ phóng to thường chỉ phủ vùng làm việc nên không tính.
  return r.x <= m.x && r.y <= m.y && r.x + r.width >= m.x + m.width && r.y + r.height >= m.y + m.height
}

export class FullscreenWatcher {
  private timer: NodeJS.Timeout | null = null
  private lastKey = ''

  constructor(
    private readonly win32: Win32,
    /** Đổi hình chữ nhật màn hình (vật lý) sang id màn hình của Electron. */
    private readonly displayIdOf: (monitor: PhysicalRect) => number,
    private readonly onChange: (displayIds: ReadonlySet<number>) => void
  ) {}

  start(): void {
    if (this.timer) return
    this.timer = setInterval(() => this.check(), POLL_MS)
    this.check()
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  check(): void {
    let ids = new Set<number>()
    try {
      const info = this.win32.foregroundWindow()
      if (info && isFullscreenWindow(info, process.pid)) ids = new Set([this.displayIdOf(info.monitor)])
    } catch (err) {
      console.warn('[fullscreen] Lỗi khi kiểm tra cửa sổ toàn màn hình:', err)
    }
    const key = [...ids].sort().join(',')
    if (key === this.lastKey) return
    this.lastKey = key
    this.onChange(ids)
  }
}
