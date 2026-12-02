// Tính lịch nhắc việc. Hàm thuần, dùng giờ địa phương (Date của JS).
// Đặt ở shared để cả main (bộ hẹn giờ) và Settings (hiển thị "lần nhắc tới") dùng chung.
import type { Reminder } from './types'

/** Lỡ quá khoảng này (vd. máy tắt) thì lời nhắc lặp lại bị bỏ qua thay vì nhắc bù. */
export const MISSED_GRACE_MS = 10 * 60_000

type Schedule = Pick<Reminder, 'repeat' | 'date' | 'time' | 'weekdays'>

function parseTime(time: string): [number, number] {
  const [h, m] = time.split(':').map(Number)
  return [h ?? 0, m ?? 0]
}

/** Lần nhắc đầu tiên SAU mốc `afterMs` (không tính đúng bằng). null = không còn lần nào. */
export function nextOccurrence(schedule: Schedule, afterMs: number): number | null {
  const [hour, minute] = parseTime(schedule.time)
  const after = new Date(afterMs)

  if (schedule.repeat === 'once') {
    const [y, mo, d] = schedule.date.split('-').map(Number)
    if (!y || !mo || !d) return null
    const at = new Date(y, mo - 1, d, hour, minute).getTime()
    return at > afterMs ? at : null
  }

  // Duyệt tối đa 8 ngày tới (đủ cho cả lặp theo tuần).
  for (let i = 0; i <= 7; i++) {
    const candidate = new Date(after.getFullYear(), after.getMonth(), after.getDate() + i, hour, minute)
    if (candidate.getTime() <= afterMs) continue
    if (schedule.repeat === 'daily' || schedule.weekdays.includes(candidate.getDay())) return candidate.getTime()
  }
  return null
}

export type ReminderCheck =
  | { kind: 'none' }
  /** Đến giờ nhắc. `late`: trễ hơn MISSED_GRACE_MS (chỉ xảy ra với nhắc một lần / đang hoãn). */
  | { kind: 'fire'; late: boolean }
  /** Lời nhắc lặp lại bị lỡ quá lâu: bỏ qua, coi như đã nhắc lúc `lastFiredAt`. */
  | { kind: 'skip'; lastFiredAt: number }

/** Mốc để tìm lần nhắc kế tiếp: lần nhắc gần nhất, hoặc lúc tạo/sửa lời nhắc. */
function baseTime(r: Reminder): number {
  return Math.max(r.lastFiredAt ?? Number.NEGATIVE_INFINITY, r.createdAt)
}

export function checkReminder(r: Reminder, now: number): ReminderCheck {
  if (!r.enabled) return { kind: 'none' }

  if (r.snoozedUntil !== null) {
    return now >= r.snoozedUntil ? { kind: 'fire', late: now - r.snoozedUntil > MISSED_GRACE_MS } : { kind: 'none' }
  }

  const first = nextOccurrence(r, baseTime(r))
  if (first === null || first > now) return { kind: 'none' }
  if (r.repeat === 'once') return { kind: 'fire', late: now - first > MISSED_GRACE_MS }

  // Lặp lại: tìm lần gần nhất đã qua.
  let latest = first
  for (let guard = 0; guard < 10_000; guard++) {
    const next = nextOccurrence(r, latest)
    if (next === null || next > now) break
    latest = next
  }
  return now - latest <= MISSED_GRACE_MS ? { kind: 'fire', late: false } : { kind: 'skip', lastFiredAt: latest }
}

/** Thời điểm nhắc kế tiếp để hiển thị (đã tính hoãn). null = không còn lần nào/đang tắt. */
export function nextDueAt(r: Reminder, now: number): number | null {
  if (!r.enabled) return null
  if (r.snoozedUntil !== null) return r.snoozedUntil
  const pending = nextOccurrence(r, baseTime(r))
  if (pending !== null && pending <= now) return pending // đến hạn, đang chờ bộ hẹn giờ xử lý
  return nextOccurrence(r, Math.max(baseTime(r), now))
}

/** "YYYY-MM-DD" theo giờ địa phương. */
export function localDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
