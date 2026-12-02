// Menu dùng chung cho khay hệ thống và menu chuột phải trên nhân vật.
import type { MenuItemConstructorOptions } from 'electron'
import { DND_FOREVER, DND_OPTIONS_MINUTES } from '../shared/constants'
import type { AppConfig, AppSettings, CharacterPatch, SettingsPatch } from '../shared/types'

export interface AppActions {
  applySettings(patch: SettingsPatch): void
  setActiveCharacter(id: string): void
  updateCharacter(id: string, patch: CharacterPatch): void
  pomodoro(action: 'start' | 'stop' | 'skip'): void
  /** Trạng thái pomodoro để hiện trong menu, null = không chạy. */
  pomodoroStatus(): string | null
  openSettings(): void
  quit(): void
}

/** Các mức cỡ nhanh trong menu chuột phải. */
const QUICK_SCALES = [0.5, 0.75, 1, 1.5, 2] as const

export function characterSwitchItems(config: AppConfig, actions: AppActions): MenuItemConstructorOptions[] {
  if (config.characters.length === 0) return [{ label: '(chưa có)', enabled: false }]
  return config.characters.map((c) => ({
    label: c.name,
    type: 'radio',
    checked: c.id === config.activeCharacterId,
    click: () => actions.setActiveCharacter(c.id)
  }))
}

export function wanderItem(settings: AppSettings, actions: AppActions): MenuItemConstructorOptions {
  return {
    label: 'Tạm dừng đi lại',
    type: 'checkbox',
    checked: !settings.wanderEnabled,
    click: (item) => actions.applySettings({ wanderEnabled: !item.checked })
  }
}

function formatUntil(until: number): string {
  if (until >= DND_FOREVER) return 'tới khi tắt'
  return `tới ${new Date(until).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
}

export function doNotDisturbItem(settings: AppSettings, actions: AppActions, now = Date.now()): MenuItemConstructorOptions {
  const until = settings.doNotDisturbUntil
  const active = until !== null && until > now
  const set = (value: number | null): void => actions.applySettings({ doNotDisturbUntil: value })
  return {
    label: active ? `Không làm phiền (${formatUntil(until)})` : 'Không làm phiền',
    submenu: [
      ...(active ? [{ label: 'Tắt Không làm phiền', click: () => set(null) }, { type: 'separator' as const }] : []),
      ...DND_OPTIONS_MINUTES.map((minutes) => ({
        label: minutes < 60 ? `Trong ${minutes} phút` : `Trong ${minutes / 60} giờ`,
        click: () => set(Date.now() + minutes * 60_000)
      })),
      { label: 'Tới khi tôi tắt', click: () => set(DND_FOREVER) }
    ]
  }
}

export function pomodoroItem(actions: AppActions): MenuItemConstructorOptions {
  const status = actions.pomodoroStatus()
  return {
    label: status ? `Pomodoro – ${status}` : 'Pomodoro',
    submenu: status
      ? [
          { label: 'Chuyển sang pha kế tiếp', click: () => actions.pomodoro('skip') },
          { label: 'Dừng pomodoro', click: () => actions.pomodoro('stop') }
        ]
      : [{ label: 'Bắt đầu phiên làm việc', click: () => actions.pomodoro('start') }]
  }
}

/** Menu chuột phải trên nhân vật. */
export function petContextMenuTemplate(
  config: AppConfig,
  characterId: string,
  actions: AppActions
): MenuItemConstructorOptions[] {
  const character = config.characters.find((c) => c.id === characterId)
  const scaleItems: MenuItemConstructorOptions[] = QUICK_SCALES.map((scale) => ({
    label: `${Math.round(scale * 100)}%`,
    type: 'radio',
    checked: character !== undefined && Math.abs(character.scale - scale) < 0.005,
    click: () => actions.updateCharacter(characterId, { scale })
  }))

  return [
    { label: character?.name ?? 'Nhân vật', enabled: false },
    { type: 'separator' },
    { label: 'Đổi nhân vật', submenu: characterSwitchItems(config, actions) },
    { label: 'Cỡ nhanh', submenu: scaleItems, enabled: character !== undefined },
    wanderItem(config.settings, actions),
    pomodoroItem(actions),
    { type: 'separator' },
    doNotDisturbItem(config.settings, actions),
    { label: 'Ẩn nhân vật', click: () => actions.applySettings({ petVisible: false }) },
    { label: 'Cài đặt…', click: () => actions.openSettings() },
    { type: 'separator' },
    { label: 'Thoát DeskPet', click: () => actions.quit() }
  ]
}
