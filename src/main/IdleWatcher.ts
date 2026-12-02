// Theo dõi người dùng rảnh (không chạm chuột/bàn phím) để cho nhân vật đi ngủ.
// Dùng powerMonitor.getSystemIdleTime() (giây), kiểm tra định kỳ: rất rẻ, không cần hook hệ thống.
import { powerMonitor } from 'electron'

const POLL_MS = 3000

export class IdleWatcher {
  private timer: NodeJS.Timeout | null = null
  private idle = false

  constructor(
    /** Ngưỡng rảnh tính bằng phút; 0 = tắt tính năng ngủ. */
    private readonly getThresholdMinutes: () => number,
    private readonly onChange: (idle: boolean) => void
  ) {}

  start(): void {
    if (this.timer) return
    this.timer = setInterval(() => this.check(), POLL_MS)
    // Khoá máy: coi như rảnh ngay; mở khoá: kiểm tra lại.
    powerMonitor.on('lock-screen', this.onLock)
    powerMonitor.on('unlock-screen', this.onUnlock)
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    powerMonitor.off('lock-screen', this.onLock)
    powerMonitor.off('unlock-screen', this.onUnlock)
  }

  /** Kiểm tra ngay (vd. khi người dùng vừa đổi ngưỡng). */
  check(): void {
    const minutes = this.getThresholdMinutes()
    const idle = minutes > 0 && powerMonitor.getSystemIdleTime() >= minutes * 60
    this.set(idle)
  }

  private readonly onLock = (): void => {
    if (this.getThresholdMinutes() > 0) this.set(true)
  }

  private readonly onUnlock = (): void => this.check()

  private set(idle: boolean): void {
    if (idle === this.idle) return
    this.idle = idle
    this.onChange(idle)
  }
}
