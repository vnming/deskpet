import { useEffect, useState } from 'react'
import { localDateKey } from '../../../../shared/schedule'
import type { Reminder, ReminderInput } from '../../../../shared/types'

export const WEEKDAYS = [
  { value: 1, short: 'T2' },
  { value: 2, short: 'T3' },
  { value: 3, short: 'T4' },
  { value: 4, short: 'T5' },
  { value: 5, short: 'T6' },
  { value: 6, short: 'T7' },
  { value: 0, short: 'CN' }
] as const

/** Đồng hồ cho giao diện: cập nhật mỗi `intervalMs`. */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

export function formatDateTime(ms: number, now: number): string {
  const date = new Date(ms)
  const time = date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  const today = localDateKey(new Date(now))
  const tomorrow = localDateKey(new Date(now + 86_400_000))
  const key = localDateKey(date)
  if (key === today) return `hôm nay ${time}`
  if (key === tomorrow) return `ngày mai ${time}`
  return `${date.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' })} ${time}`
}

/** Mô tả kiểu lặp ngắn gọn để hiện trên thẻ. */
export function describeRepeat(r: Pick<Reminder, 'repeat' | 'date' | 'weekdays'>): string {
  if (r.repeat === 'daily') return 'Hằng ngày'
  if (r.repeat === 'weekly') {
    return WEEKDAYS.filter((d) => r.weekdays.includes(d.value))
      .map((d) => d.short)
      .join(', ')
  }
  const [y, m, d] = r.date.split('-')
  return `${d}/${m}/${y}`
}

export function defaultInput(): ReminderInput {
  const soon = new Date(Date.now() + 10 * 60_000)
  soon.setMinutes(Math.ceil(soon.getMinutes() / 5) * 5, 0, 0)
  return {
    text: '',
    enabled: true,
    repeat: 'once',
    date: localDateKey(soon),
    time: `${String(soon.getHours()).padStart(2, '0')}:${String(soon.getMinutes()).padStart(2, '0')}`,
    weekdays: [1, 2, 3, 4, 5],
    sound: true,
    notify: true
  }
}

export function toInput(r: Reminder): ReminderInput {
  const { text, enabled, repeat, date, time, weekdays, sound, notify } = r
  return { text, enabled, repeat, date: date || localDateKey(new Date()), time, weekdays, sound, notify }
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
