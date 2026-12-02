// Tiện ích lời thoại: chọn câu, đếm ký tự hiển thị (tiếng Việt có dấu), thời lượng bong bóng.
import type { BubbleStyle } from './types'

const segmenter = new Intl.Segmenter('vi', { granularity: 'grapheme' })

/**
 * Tách chuỗi thành các "ký tự hiển thị" (grapheme). Quan trọng với tiếng Việt:
 * "ệ" có thể là 1 hoặc 3 code point (e + dấu mũ + dấu nặng), gõ từng code point sẽ thấy dấu rơi lẻ.
 */
export function graphemes(text: string): string[] {
  return Array.from(segmenter.segment(text), (s) => s.segment)
}

/** Thời gian gõ hết câu (ms). */
export function typingDurationMs(text: string, typingSpeed: number): number {
  if (typingSpeed <= 0) return 0
  return Math.round((graphemes(text).length / typingSpeed) * 1000)
}

/** Tổng thời gian bong bóng hiện: gõ chữ + đọc. */
export function speechDurationMs(text: string, style: Pick<BubbleStyle, 'typingSpeed' | 'durationSeconds'>): number {
  return typingDurationMs(text, style.typingSpeed) + style.durationSeconds * 1000
}

/** Chọn ngẫu nhiên một câu, tránh lặp lại câu vừa nói (nếu có lựa chọn khác). */
export function pickLine(lines: readonly string[], previous: string | null, random: () => number = Math.random): string | null {
  if (lines.length === 0) return null
  const pool = lines.length > 1 && previous !== null ? lines.filter((l) => l !== previous) : lines
  return pool[Math.floor(random() * pool.length)] ?? pool[0] ?? null
}

/** Buổi sáng: 5:00–10:59. */
export function isMorning(date: Date): boolean {
  const h = date.getHours()
  return h >= 5 && h < 11
}
