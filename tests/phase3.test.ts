import { describe, expect, it } from 'vitest'
import { BUBBLE_GAP, BUBBLE_TAIL, placeBubble } from '../src/main/petLayout'
import { advancePomodoro, startPomodoro } from '../src/shared/pomodoro'
import { MISSED_GRACE_MS, checkReminder, localDateKey, nextDueAt, nextOccurrence } from '../src/shared/schedule'
import { graphemes, isMorning, pickLine, speechDurationMs, typingDurationMs } from '../src/shared/speech'
import type { PomodoroConfig, Reminder } from '../src/shared/types'

/** Giờ địa phương -> epoch ms (test không phụ thuộc múi giờ máy). */
const at = (y: number, mo: number, d: number, h = 0, mi = 0): number => new Date(y, mo - 1, d, h, mi).getTime()
const MIN = 60_000

function reminder(overrides: Partial<Reminder> = {}): Reminder {
  return {
    id: 'r',
    text: 'Uống nước',
    enabled: true,
    repeat: 'daily',
    date: '',
    time: '09:00',
    weekdays: [],
    intervalMinutes: 30,
    sound: true,
    notify: true,
    createdAt: at(2026, 12, 1, 8, 0),
    lastFiredAt: null,
    snoozedUntil: null,
    ...overrides
  }
}

describe('nextOccurrence', () => {
  it('hằng ngày: hôm nay nếu chưa tới giờ, mai nếu đã qua', () => {
    const r = reminder()
    expect(nextOccurrence(r, at(2026, 12, 1, 8, 0))).toBe(at(2026, 12, 1, 9, 0))
    expect(nextOccurrence(r, at(2026, 12, 1, 9, 0))).toBe(at(2026, 12, 2, 9, 0)) // đúng bằng thì tính lần sau
    expect(nextOccurrence(r, at(2026, 12, 31, 23, 0))).toBe(at(2027, 1, 1, 9, 0)) // qua năm mới
  })

  it('hằng tuần: chỉ vào các thứ đã chọn', () => {
    // 2026-12-01 là thứ Ba (2). Chọn thứ Hai (1) và thứ Sáu (5).
    const r = reminder({ repeat: 'weekly', weekdays: [1, 5] })
    expect(nextOccurrence(r, at(2026, 12, 1, 10, 0))).toBe(at(2026, 12, 4, 9, 0))
    expect(nextOccurrence(r, at(2026, 12, 4, 9, 0))).toBe(at(2026, 12, 7, 9, 0))
  })

  it('một lần: đúng ngày giờ, đã qua thì không còn', () => {
    const r = reminder({ repeat: 'once', date: '2026-12-03', time: '14:30' })
    expect(nextOccurrence(r, at(2026, 12, 1))).toBe(at(2026, 12, 3, 14, 30))
    expect(nextOccurrence(r, at(2026, 12, 3, 14, 30))).toBeNull()
  })
})

describe('checkReminder', () => {
  it('chưa tới giờ thì không nhắc, tới giờ thì nhắc', () => {
    const r = reminder()
    expect(checkReminder(r, at(2026, 12, 1, 8, 59))).toEqual({ kind: 'none' })
    expect(checkReminder(r, at(2026, 12, 1, 9, 0))).toEqual({ kind: 'fire', late: false })
  })

  it('đã nhắc hôm nay thì chờ tới mai', () => {
    const r = reminder({ lastFiredAt: at(2026, 12, 1, 9, 0) })
    expect(checkReminder(r, at(2026, 12, 1, 18, 0))).toEqual({ kind: 'none' })
    expect(checkReminder(r, at(2026, 12, 2, 9, 0, )).kind).toBe('fire')
  })

  it('lặp lại bị lỡ quá lâu (máy tắt) thì bỏ qua, không nhắc bù', () => {
    const r = reminder({ lastFiredAt: at(2026, 12, 1, 9, 0) })
    const result = checkReminder(r, at(2026, 12, 4, 15, 0))
    expect(result).toEqual({ kind: 'skip', lastFiredAt: at(2026, 12, 4, 9, 0) })
  })

  it('lặp lại lỡ trong khoảng cho phép thì vẫn nhắc', () => {
    const r = reminder()
    expect(checkReminder(r, at(2026, 12, 1, 9, 0) + MISSED_GRACE_MS - 1)).toEqual({ kind: 'fire', late: false })
  })

  it('nhắc một lần bị lỡ thì vẫn nhắc, đánh dấu trễ; nhắc xong thì thôi', () => {
    const r = reminder({ repeat: 'once', date: '2026-12-02', time: '09:00' })
    const late = at(2026, 12, 2, 13, 0)
    expect(checkReminder(r, late)).toEqual({ kind: 'fire', late: true })
    expect(checkReminder({ ...r, lastFiredAt: late }, late + MIN)).toEqual({ kind: 'none' })
  })

  it('tạo lời nhắc với giờ đã qua thì không nhắc ngay', () => {
    const r = reminder({ createdAt: at(2026, 12, 1, 10, 0) }) // 9:00 hôm nay đã qua lúc tạo
    expect(checkReminder(r, at(2026, 12, 1, 10, 1))).toEqual({ kind: 'none' })
    expect(nextDueAt(r, at(2026, 12, 1, 10, 1))).toBe(at(2026, 12, 2, 9, 0))
  })

  it('hoãn: nhắc lại đúng giờ hoãn', () => {
    const r = reminder({ lastFiredAt: at(2026, 12, 1, 9, 0), snoozedUntil: at(2026, 12, 1, 9, 5) })
    expect(checkReminder(r, at(2026, 12, 1, 9, 4))).toEqual({ kind: 'none' })
    expect(checkReminder(r, at(2026, 12, 1, 9, 5))).toEqual({ kind: 'fire', late: false })
    expect(nextDueAt(r, at(2026, 12, 1, 9, 1))).toBe(at(2026, 12, 1, 9, 5))
  })

  it('lời nhắc đang tắt thì không làm gì', () => {
    const r = reminder({ enabled: false })
    expect(checkReminder(r, at(2026, 12, 1, 9, 0))).toEqual({ kind: 'none' })
    expect(nextDueAt(r, at(2026, 12, 1, 9, 0))).toBeNull()
  })
})

describe('localDateKey', () => {
  it('định dạng YYYY-MM-DD theo giờ địa phương', () => {
    expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
})

describe('pomodoro', () => {
  const cfg: PomodoroConfig = { workMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15, cyclesBeforeLongBreak: 2 }

  it('làm việc -> nghỉ ngắn -> làm việc -> nghỉ dài -> làm việc (đếm lại)', () => {
    let state = startPomodoro(0, cfg)
    expect(advancePomodoro(state, 24 * MIN, cfg)).toEqual({ kind: 'running' })

    const phases: string[] = []
    let now = 0
    for (let i = 0; i < 4; i++) {
      now = state.endsAt
      const step = advancePomodoro(state, now, cfg)
      if (step.kind !== 'next') throw new Error('expected next')
      phases.push(step.state.phase)
      state = step.state
    }
    expect(phases).toEqual(['shortBreak', 'work', 'longBreak', 'work'])
    expect(state.completedWork).toBe(0)
    expect(state.endsAt - state.startedAt).toBe(25 * MIN)
  })

  it('pha mới bắt đầu từ lúc phát hiện, không cộng dồn trễ', () => {
    const state = startPomodoro(0, cfg)
    const step = advancePomodoro(state, 30 * MIN, cfg)
    expect(step.kind === 'next' && step.state.startedAt).toBe(30 * MIN)
  })

  it('trễ quá lâu (máy tắt) thì báo dừng', () => {
    const state = startPomodoro(0, cfg)
    expect(advancePomodoro(state, 25 * MIN + 61 * MIN, cfg)).toEqual({ kind: 'stale' })
  })
})

describe('speech', () => {
  it('đếm ký tự tiếng Việt theo grapheme, kể cả dạng tổ hợp (NFD)', () => {
    const composed = 'Việt'
    const decomposed = composed.normalize('NFD')
    expect(decomposed.length).toBeGreaterThan(composed.length)
    expect(graphemes(decomposed)).toHaveLength(4)
    expect(graphemes(decomposed).join('')).toBe(decomposed)
  })

  it('thời lượng = gõ chữ + đọc', () => {
    expect(typingDurationMs('abcd', 2)).toBe(2000)
    expect(typingDurationMs('abcd', 0)).toBe(0)
    expect(speechDurationMs('abcd', { typingSpeed: 4, durationSeconds: 3 })).toBe(4000)
  })

  it('chọn câu không lặp lại câu trước nếu có lựa chọn khác', () => {
    const lines = ['a', 'b']
    for (let i = 0; i < 20; i++) expect(pickLine(lines, 'a', () => i / 20)).toBe('b')
    expect(pickLine(['a'], 'a')).toBe('a')
    expect(pickLine([], null)).toBeNull()
  })

  it('buổi sáng là 5:00–10:59', () => {
    expect(isMorning(new Date(2026, 0, 1, 4, 59))).toBe(false)
    expect(isMorning(new Date(2026, 0, 1, 5, 0))).toBe(true)
    expect(isMorning(new Date(2026, 0, 1, 10, 59))).toBe(true)
    expect(isMorning(new Date(2026, 0, 1, 11, 0))).toBe(false)
  })
})

describe('placeBubble', () => {
  const workArea = { x: 0, y: 0, width: 1920, height: 1040 }
  const sprite = { x: 900, y: 840, width: 200, height: 200 }

  it('đặt phía trên, canh giữa; cửa sổ đối xứng quanh tâm ảnh', () => {
    const p = placeBubble(sprite, { width: 300, height: 60 }, workArea)
    expect(p.placement).toBe('above')
    expect(p.offsetX).toBe(-150)
    expect(p.tailX).toBe(150)
    expect(p.window).toEqual({ x: 850, y: 840 - 60 - BUBBLE_TAIL - BUBBLE_GAP, width: 300, height: 272 })
    // Ảnh nằm chính giữa theo chiều ngang của cửa sổ.
    expect(p.window.x + p.window.width / 2).toBe(sprite.x + sprite.width / 2)
  })

  it('bong bóng nhỏ hơn ảnh thì cửa sổ không rộng thêm', () => {
    const p = placeBubble(sprite, { width: 120, height: 40 }, workArea)
    expect(p.window.width).toBe(200)
    expect(p.window.x).toBe(900)
  })

  it('sát mép phải: bong bóng dịch vào trong, mũi nhọn vẫn chỉ vào nhân vật', () => {
    const edge = { x: 1820, y: 840, width: 100, height: 200 }
    const p = placeBubble(edge, { width: 300, height: 60 }, workArea)
    const left = 1870 + p.offsetX
    expect(left + 300).toBeLessThanOrEqual(1920 - 6)
    expect(left + p.tailX).toBeGreaterThan(1830) // mũi nhọn hướng về phía nhân vật
    expect(p.window.x + p.window.width / 2).toBe(1870)
  })

  it('không đủ chỗ phía trên thì đặt phía dưới', () => {
    const top = { x: 900, y: 20, width: 200, height: 200 }
    const p = placeBubble(top, { width: 300, height: 60 }, workArea)
    expect(p.placement).toBe('below')
    expect(p.window.y).toBe(20)
  })
})
