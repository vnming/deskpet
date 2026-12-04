// Menu dùng chung cho khay hệ thống và menu chuột phải trên nhân vật.
import type { MenuItemConstructorOptions } from 'electron'
import { DND_FOREVER, DND_OPTIONS_MINUTES, MAX_SHOWN_CHARACTERS } from '../shared/constants'
import type { AppConfig, AppSettings, CharacterPatch, SettingsPatch } from '../shared/types'

export interface AppActions {
  applySettings(patch: SettingsPatch): void
  setCharacterShown(id: string, shown: boolean): void
  updateCharacter(id: string, patch: CharacterPatch): void
  /** Bảo một nhân vật bay hoặc nhào lộn ngay. */
  petTrick(id: string, trick: 'fly' | 'flip'): void
  pomodoro(action: 'start' | 'stop' | 'skip'): void
  /** Trạng thái pomodoro để hiện trong menu, null = không chạy. */
  pomodoroStatus(): string | null
  openSettings(): void
  quit(): void
}

/** Các mức cỡ nhanh trong menu chuột phải. */
const QUICK_SCALES = [0.5, 0.75, 1, 1.5, 2] as const

/** Danh sách nhân vật có dấu tích = đang hiện; bấm để hiện/ẩn từng nhân vật. */
export function characterSwitchItems(config: AppConfig, actions: AppActions): MenuItemConstructorOptions[] {
  if (config.characters.length === 0) return [{ label: '(chưa có)', enabled: false }]
  const full = config.shownCharacterIds.length >= MAX_SHOWN_CHARACTERS
  return config.characters.map((c) => {
    const shown = config.shownCharacterIds.includes(c.id)
    return {
      label: c.name,
      type: 'checkbox',
      checked: shown,
      enabled: shown || !full,
      click: () => actions.setCharacterShown(c.id, !shown)
    }
  })
}

export function wanderItem(settings: AppSettings, actions: AppActions): MenuItemConstructorOptions {
  return {
    label: 'Tạm dừng đi lại',
    type: 'checkbox',
    checked: !settings.wanderEnabled,
    click: (item) => actions.applySettings({ wanderEnabled: !item.checked })
  }
}

export function runItem(settings: AppSettings, actions: AppActions): MenuItemConstructorOptions {
  return {
    label: 'Chạy liên tục',
    type: 'checkbox',
    checked: settings.running,
    enabled: settings.wanderEnabled,
    click: (item) => actions.applySettings({ running: item.checked })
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
    { label: 'Nhân vật hiện trên màn hình', submenu: characterSwitchItems(config, actions) },
    { label: 'Cỡ nhanh', submenu: scaleItems, enabled: character !== undefined },
    { label: 'Bay lên', click: () => actions.petTrick(characterId, 'fly') },
    { label: 'Nhào lộn', click: () => actions.petTrick(characterId, 'flip') },
    wanderItem(config.settings, actions),
    runItem(config.settings, actions),
    {
      label: 'Đứng trên cửa sổ khác',
      type: 'checkbox',
      checked: config.settings.walkOnWindows,
      click: (item) => actions.applySettings({ walkOnWindows: item.checked })
    },
    pomodoroItem(actions),
    { type: 'separator' },
    doNotDisturbItem(config.settings, actions),
    { label: 'Ẩn nhân vật này', click: () => actions.setCharacterShown(characterId, false) },
    { label: 'Ẩn tất cả', click: () => actions.applySettings({ petVisible: false }) },
    { label: 'Cài đặt…', click: () => actions.openSettings() },
    { type: 'separator' },
    { label: 'Thoát DeskPet', click: () => actions.quit() }
  ]
}
