// Bộ hẹn giờ nhắc việc + pomodoro. Logic lịch nằm ở shared/schedule.ts và shared/pomodoro.ts (thuần);
// lớp này chỉ kiểm tra định kỳ, cập nhật trạng thái vào ConfigStore và gọi hàm "giao" lời nhắc.
// Trạng thái (lần nhắc gần nhất, hoãn, pha pomodoro) được lưu trong cấu hình nên còn nguyên sau khi khởi động lại.
import { powerMonitor } from 'electron'
import { advancePomodoro, phaseDurationMs, pomodoroMessage, startPomodoro } from '../shared/pomodoro'
import { checkReminder } from '../shared/schedule'
import type { Reminder } from '../shared/types'
import type { ConfigStore } from './ConfigStore'

/** Kiểm tra mỗi 10 giây: rẻ, và nhắc đúng giờ trong sai số vài giây. */
const CHECK_MS = 10_000

export interface ReminderDelivery {
  reminder(reminder: Reminder, late: boolean): void
  pomodoro(message: string): void
}

export class ReminderService {
  private timer: NodeJS.Timeout | null = null

  constructor(
    private readonly store: ConfigStore,
    private readonly deliver: ReminderDelivery
  ) {}

  start(): void {
    if (this.timer) return
    this.timer = setInterval(() => this.check(), CHECK_MS)
    powerMonitor.on('resume', this.check)
    powerMonitor.on('unlock-screen', this.check)
    this.check()
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    powerMonitor.off('resume', this.check)
    powerMonitor.off('unlock-screen', this.check)
  }

  readonly check = (): void => {
    const now = Date.now()
    const config = this.store.get()

    for (const reminder of config.reminders) {
      const result = checkReminder(reminder, now)
      if (result.kind === 'fire') {
        this.store.setReminderRuntime(reminder.id, { lastFiredAt: now, snoozedUntil: null })
        this.deliver.reminder(reminder, result.late)
      } else if (result.kind === 'skip') {
        this.store.setReminderRuntime(reminder.id, { lastFiredAt: result.lastFiredAt })
      }
    }

    if (config.pomodoro) {
      const step = advancePomodoro(config.pomodoro, now, config.settings.pomodoro)
      if (step.kind === 'next') {
        this.store.setPomodoro(step.state)
        this.deliver.pomodoro(pomodoroMessage(step.state, config.settings.pomodoro))
      } else if (step.kind === 'stale') {
        this.store.setPomodoro(null)
      }
    }
  }

  snooze(id: string, minutes: number): void {
    this.store.setReminderRuntime(id, { snoozedUntil: Date.now() + minutes * 60_000 })
  }

  /** Nhắc thử ngay, không ảnh hưởng lịch. */
  test(id: string): void {
    const reminder = this.store.getReminder(id)
    if (reminder) this.deliver.reminder(reminder, false)
  }

  pomodoroStart(): void {
    this.store.setPomodoro(startPomodoro(Date.now(), this.store.get().settings.pomodoro))
  }

  pomodoroStop(): void {
    this.store.setPomodoro(null)
  }

  /** Bỏ qua pha hiện tại, chuyển ngay sang pha kế tiếp. */
  pomodoroSkip(): void {
    const { pomodoro, settings } = this.store.get()
    if (!pomodoro) return
    const now = Date.now()
    const step = advancePomodoro({ ...pomodoro, endsAt: now }, now, settings.pomodoro)
    if (step.kind === 'next') this.store.setPomodoro(step.state)
  }

  /** Mô tả ngắn trạng thái pomodoro cho menu. */
  pomodoroStatus(now = Date.now()): string | null {
    const { pomodoro, settings } = this.store.get()
    if (!pomodoro) return null
    const minutesLeft = Math.max(0, Math.ceil((pomodoro.endsAt - now) / 60_000))
    const label = pomodoro.phase === 'work' ? 'Làm việc' : 'Nghỉ'
    const total = Math.round(phaseDurationMs(pomodoro.phase, settings.pomodoro) / 60_000)
    return `${label}: còn ${minutesLeft}/${total} phút`
  }
}
