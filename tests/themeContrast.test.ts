// Kiểm tra độ tương phản WCAG của theme Settings: đọc trực tiếp tokens.css nên không thể lệch khỏi giao diện thật.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { THEME_ACCENTS, THEME_MODES, THEME_WINDOW_BACKGROUND } from '../src/shared/constants'

const css = readFileSync(join(__dirname, '../src/renderer/settings/theme/tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

type Vars = Record<string, string>

/** Gom biến của mọi khối có selector khớp `match`. */
function blockVars(match: (selector: string) => boolean): Vars {
  const vars: Vars = {}
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    if (!selector || !body || !match(selector.trim())) continue
    for (const [, name, value] of body.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) vars[name!] = value!.trim()
  }
  return vars
}

function themeVars(mode: 'light' | 'dark', accent: string): Vars {
  return {
    ...blockVars((s) => s === `[data-theme='${mode}']`),
    ...blockVars((s) => s.split(',').map((part) => part.trim()).includes(`[data-theme='${mode}'][data-accent='${accent}']`))
  }
}

function luminance(hex: string): number {
  const channel = (i: number): number => {
    const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2)
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

/** [chữ/phần tử, nền, tối thiểu]. 4,5 = chữ thường (AA); 3 = thành phần giao diện/viền/focus ring. */
const PAIRS: [string, string, number][] = [
  ['text', 'bg', 4.5],
  ['text', 'surface', 4.5],
  ['text', 'surface-2', 4.5],
  ['text', 'surface-3', 4.5],
  ['text-muted', 'bg', 4.5],
  ['text-muted', 'surface', 4.5],
  ['text-muted', 'surface-2', 4.5],
  ['on-primary', 'primary', 4.5],
  ['primary-ink', 'surface', 4.5],
  ['primary-ink', 'bg', 4.5],
  ['primary-ink', 'primary-soft', 4.5],
  ['text', 'primary-soft', 4.5],
  ['on-accent', 'accent', 4.5],
  ['on-danger', 'danger', 4.5],
  ['success-text', 'success-bg', 4.5],
  ['warning-text', 'warning-bg', 4.5],
  ['danger-text', 'danger-bg', 4.5],
  ['info-text', 'info-bg', 4.5],
  ['danger-text', 'surface', 4.5],
  // Thành phần giao diện: viền nét vẽ, focus ring, nút chính phải nhìn rõ trên nền.
  ['outline', 'surface', 3],
  ['outline', 'bg', 3],
  ['primary', 'surface', 3],
  ['primary', 'bg', 3]
]

describe('theme Settings: độ tương phản', () => {
  for (const mode of ['light', 'dark'] as const) {
    for (const accent of THEME_ACCENTS) {
      it(`${mode} / ${accent}: mọi cặp màu chính đạt ngưỡng`, () => {
        const vars = themeVars(mode, accent)
        const failures: string[] = []
        for (const [fg, bg, min] of PAIRS) {
          const a = vars[fg]
          const b = vars[bg]
          if (!a || !b) {
            failures.push(`thiếu token ${!a ? fg : bg}`)
            continue
          }
          const ratio = contrast(a, b)
          if (ratio < min) failures.push(`${fg} ${a} trên ${bg} ${b} = ${ratio.toFixed(2)} (< ${min})`)
        }
        expect(failures).toEqual([])
      })
    }

    it(`${mode}: màu nền cửa sổ khớp --bg (tránh chớp trắng khi mở)`, () => {
      expect(THEME_WINDOW_BACKGROUND[mode]).toBe(themeVars(mode, 'pink').bg)
    })
  }

  it('có đủ preset màu chủ đạo cho cả hai chế độ', () => {
    for (const mode of THEME_MODES.filter((m) => m !== 'system')) {
      for (const accent of THEME_ACCENTS) {
        const vars = themeVars(mode as 'light' | 'dark', accent)
        for (const token of ['primary', 'on-primary', 'primary-soft', 'primary-ink']) {
          expect(vars[token], `${mode}/${accent} thiếu --${token}`).toMatch(/^#[0-9a-f]{6}$/i)
        }
      }
    }
  })
})
