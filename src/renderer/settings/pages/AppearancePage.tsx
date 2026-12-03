import { Monitor, Moon, Palette, Sun, SunMoon } from 'lucide-react'
import type { ReactNode } from 'react'
import { THEME_ACCENTS } from '../../../shared/constants'
import type { AppSettings, ThemeMode } from '../../../shared/types'
import { Page } from '../components/layout/Page'
import { Card, cx, useToast } from '../components/ui'
import { ACCENT_LABELS } from '../theme/labels'
import styles from './AppearancePage.module.css'

const MODES: { id: ThemeMode; label: string; hint: string; icon: ReactNode }[] = [
  { id: 'system', label: 'Theo hệ thống', hint: 'Giống chế độ của Windows', icon: <Monitor size={22} aria-hidden="true" /> },
  { id: 'light', label: 'Sáng', hint: 'Nền sữa dâu', icon: <Sun size={22} aria-hidden="true" /> },
  { id: 'dark', label: 'Tối', hint: 'Nền tím than dịu', icon: <Moon size={22} aria-hidden="true" /> }
]

export function AppearancePage({ settings }: { settings: AppSettings }): React.JSX.Element {
  const toast = useToast()

  function update(patch: Partial<Pick<AppSettings, 'themeMode' | 'themeAccent'>>): void {
    window.settingsApi.updateSettings(patch).catch(() => {
      toast.show('Không lưu được giao diện. Hãy khởi động lại DeskPet rồi thử lại.', 'danger')
    })
  }

  return (
    <Page title="Giao diện" description="Chọn chế độ sáng/tối và màu chủ đạo cho cửa sổ Cài đặt. Lưu ngay khi bạn chọn.">
      <Card title="Chế độ" icon={<SunMoon size={20} />}>
        <div role="radiogroup" aria-label="Chế độ giao diện" className={styles.options}>
          {MODES.map((mode) => (
            <label key={mode.id} className={cx(styles.option, settings.themeMode === mode.id && styles.selected)}>
              <input
                type="radio"
                name="theme-mode"
                className={styles.radio}
                checked={settings.themeMode === mode.id}
                onChange={() => update({ themeMode: mode.id })}
              />
              <span className={styles.optionIcon}>{mode.icon}</span>
              <span className={styles.optionText}>
                <span className={styles.optionLabel}>{mode.label}</span>
                <span className={styles.optionHint}>{mode.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </Card>

      <Card title="Màu chủ đạo" icon={<Palette size={20} />}>
        <div role="radiogroup" aria-label="Màu chủ đạo" className={styles.options}>
          {THEME_ACCENTS.map((accent) => (
            <label
              key={accent}
              data-accent={accent}
              className={cx(styles.option, styles.swatchOption, settings.themeAccent === accent && styles.selected)}
            >
              <input
                type="radio"
                name="theme-accent"
                className={styles.radio}
                checked={settings.themeAccent === accent}
                onChange={() => update({ themeAccent: accent })}
              />
              <span className={styles.swatch} aria-hidden="true" />
              <span className={styles.optionLabel}>{ACCENT_LABELS[accent]}</span>
            </label>
          ))}
        </div>
      </Card>
    </Page>
  )
}
