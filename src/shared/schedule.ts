// Tính lịch nhắc việc. Hàm thuần, dùng giờ địa phương (Date của JS).
// Đặt ở shared để cả main (bộ hẹn giờ) và Settings (hiển thị "lần nhắc tới") dùng chung.
import type { Reminder } from './types'

/** Lỡ quá khoảng này (vd. máy tắt) thì lời nhắc lặp lại bị bỏ qua thay vì nhắc bù. */
export const MISSED_GRACE_MS = 10 * 60_000

const HOUR_MS = 3_600_000

type Schedule = Pick<Reminder, 'repeat' | 'date' | 'time' | 'weekdays' | 'intervalMinutes'>

function parseTime(time: string): [number, number] {
  const [h, m] = time.split(':').map(Number)
  return [h ?? 0, m ?? 0]
}

/** Thời điểm `date` + `time` (giờ địa phương), null nếu ngày sai. */
function startOf(schedule: Schedule): number | null {
  const [hour, minute] = parseTime(schedule.time)
  const [y, mo, d] = schedule.date.split('-').map(Number)
  if (!y || !mo || !d) return null
  return new Date(y, mo - 1, d, hour, minute).getTime()
}

function intervalMs(schedule: Schedule): number {
  return Math.max(1, Math.round(schedule.intervalMinutes || 1)) * 60_000
}

/**
 * Lần nhắc gần nhất KHÔNG SAU mốc `atMs` của lịch lặp hằng giờ / mỗi N phút. Tính thẳng bằng phép chia (không
 * duyệt từng lần) nên máy tắt cả tuần với khoảng 1 phút vẫn nhanh. null = chưa tới lần đầu.
 */
function latestRegularOccurrence(schedule: Schedule, atMs: number): number | null {
  if (schedule.repeat === 'hourly') {
    const [, minute] = parseTime(schedule.time)
    const at = new Date(atMs)
    const candidate = new Date(at.getFullYear(), at.getMonth(), at.getDate(), at.getHours(), minute).getTime()
    return candidate <= atMs ? candidate : candidate - HOUR_MS
  }
  const start = startOf(schedule)
  if (start === null || atMs < start) return null
  const step = intervalMs(schedule)
  return start + Math.floor((atMs - start) / step) * step
}

/** Lần nhắc đầu tiên SAU mốc `afterMs` (không tính đúng bằng). null = không còn lần nào. */
export function nextOccurrence(schedule: Schedule, afterMs: number): number | null {
  if (schedule.repeat === 'hourly') {
    return (latestRegularOccurrence(schedule, afterMs) ?? afterMs) + HOUR_MS
  }
  if (schedule.repeat === 'interval') {
    const start = startOf(schedule)
    if (start === null) return null
    const latest = latestRegularOccurrence(schedule, afterMs)
    return latest === null ? start : latest + intervalMs(schedule)
  }

  const [hour, minute] = parseTime(schedule.time)
  if (schedule.repeat === 'once') {
    const at = startOf(schedule)
    return at !== null && at > afterMs ? at : null
  }

  // Hằng ngày / hằng tuần: duyệt tối đa 8 ngày tới (đủ cho cả lặp theo tuần).
  const after = new Date(afterMs)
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
  if (r.repeat === 'hourly' || r.repeat === 'interval') {
    latest = latestRegularOccurrence(r, now) ?? first
  } else {
    for (let guard = 0; guard < 10_000; guard++) {
      const next = nextOccurrence(r, latest)
      if (next === null || next > now) break
      latest = next
    }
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
