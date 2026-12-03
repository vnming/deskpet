// Nhắc việc hằng giờ và mỗi N phút.
import { describe, expect, it } from 'vitest'
import { checkReminder, nextDueAt, nextOccurrence } from '../src/shared/schedule'
import type { Reminder } from '../src/shared/types'

const at = (h: number, m: number, day = 3): number => new Date(2026, 11, day, h, m).getTime()

function reminder(overrides: Partial<Reminder> = {}): Reminder {
  return {
    id: 'r',
    text: 'Đứng dậy vươn vai',
    enabled: true,
    repeat: 'hourly',
    date: '2026-12-03',
    time: '00:15',
    weekdays: [],
    intervalMinutes: 30,
    sound: true,
    notify: true,
    createdAt: at(9, 0),
    lastFiredAt: null,
    snoozedUntil: null,
    ...overrides
  }
}

describe('hằng giờ', () => {
  it('nhắc mỗi giờ vào phút đã chọn (bỏ qua giờ của `time`)', () => {
    const r = reminder({ time: '07:15' })
    expect(nextOccurrence(r, at(9, 0))).toBe(at(9, 15))
    expect(nextOccurrence(r, at(9, 15))).toBe(at(10, 15))
    expect(nextOccurrence(r, at(23, 40))).toBe(at(0, 15, 4))
  })

  it('đến giờ thì nhắc, lỡ quá lâu thì bỏ qua và chờ lần sau', () => {
    const r = reminder()
    expect(checkReminder(r, at(9, 14))).toEqual({ kind: 'none' })
    expect(checkReminder(r, at(9, 16))).toEqual({ kind: 'fire', late: false })
    // Máy tắt từ 9:00 tới 13:40: lần gần nhất 13:15 đã quá 10 phút → bỏ qua, ghi nhận 13:15.
    expect(checkReminder(r, at(13, 40))).toEqual({ kind: 'skip', lastFiredAt: at(13, 15) })
    expect(nextDueAt({ ...r, lastFiredAt: at(13, 15) }, at(13, 40))).toBe(at(14, 15))
  })
})

describe('mỗi N phút', () => {
  it('bắt đầu đúng giờ bắt đầu rồi cách đều N phút', () => {
    const r = reminder({ repeat: 'interval', time: '09:00', intervalMinutes: 45 })
    expect(nextOccurrence(r, at(8, 0))).toBe(at(9, 0))
    expect(nextOccurrence(r, at(9, 0))).toBe(at(9, 45))
    expect(nextOccurrence(r, at(10, 0))).toBe(at(10, 30))
    // Qua ngày vẫn tiếp tục đều đặn (không đặt lại theo ngày).
    expect(nextOccurrence(r, at(23, 50))).toBe(at(0, 0, 4)) // 09:00 + 20 × 45 phút
  })

  it('nhắc khi tới lần kế tiếp', () => {
    const r = reminder({ repeat: 'interval', time: '09:00', intervalMinutes: 30, lastFiredAt: at(9, 30) })
    expect(checkReminder(r, at(9, 59))).toEqual({ kind: 'none' })
    expect(checkReminder(r, at(10, 0))).toEqual({ kind: 'fire', late: false })
  })

  it('khoảng 1 phút, máy tắt cả tuần: tính thẳng, bỏ qua về lần gần nhất', () => {
    const r = reminder({ repeat: 'interval', time: '09:00', intervalMinutes: 1, lastFiredAt: at(9, 0) })
    const weekLater = at(9, 0, 10) + 30 * 60_000 + 30_000
    // 1 phút một lần nên lần gần nhất vừa mới qua → nhắc ngay, không cần duyệt 10 nghìn lần.
    expect(checkReminder(r, weekLater)).toEqual({ kind: 'fire', late: false })
  })

  it('chưa tới ngày bắt đầu thì chưa nhắc', () => {
    const r = reminder({ repeat: 'interval', date: '2026-12-05', time: '08:00', intervalMinutes: 60 })
    expect(checkReminder(r, at(12, 0))).toEqual({ kind: 'none' })
    expect(nextDueAt(r, at(12, 0))).toBe(at(8, 0, 5))
  })
})
