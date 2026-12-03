// Áp theme lên <html> bằng data-attribute; mọi màu nằm trong tokens.css.
import { useEffect } from 'react'
import type { ThemeAccent, ThemeMode } from '../../../shared/types'

const DARK_QUERY = '(prefers-color-scheme: dark)'

export function resolveTheme(mode: ThemeMode, systemDark: boolean): 'light' | 'dark' {
  if (mode === 'system') return systemDark ? 'dark' : 'light'
  return mode
}

export function applyTheme(mode: ThemeMode, accent: ThemeAccent): void {
  const root = document.documentElement
  root.dataset.theme = resolveTheme(mode, window.matchMedia(DARK_QUERY).matches)
  root.dataset.accent = accent
}

/** Giữ <html data-theme/data-accent> đúng với cài đặt; ở chế độ "theo hệ thống" thì nghe thay đổi của Windows. */
export function useTheme(mode: ThemeMode, accent: ThemeAccent): void {
  useEffect(() => {
    applyTheme(mode, accent)
    if (mode !== 'system') return
    const query = window.matchMedia(DARK_QUERY)
    const onChange = (): void => applyTheme(mode, accent)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [mode, accent])
}
