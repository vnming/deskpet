// Menu dùng chung cho khay hệ thống và menu chuột phải trên nhân vật.
import type { MenuItemConstructorOptions } from 'electron'
import type { AppConfig, AppSettings, CharacterPatch } from '../shared/types'

export interface AppActions {
  applySettings(patch: Partial<AppSettings>): void
  setActiveCharacter(id: string): void
  updateCharacter(id: string, patch: CharacterPatch): void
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
    { type: 'separator' },
    { label: 'Ẩn nhân vật', click: () => actions.applySettings({ petVisible: false }) },
    { label: 'Cài đặt…', click: () => actions.openSettings() },
    { type: 'separator' },
    { label: 'Thoát DeskPet', click: () => actions.quit() }
  ]
}
