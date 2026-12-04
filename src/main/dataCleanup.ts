// Xoá một phần dữ liệu người dùng khi gỡ cài đặt. Dùng chung cho hộp thoại trong app và cho trình gỡ NSIS
// (trình gỡ chạy `DeskPet.exe --deskpet-cleanup=characters,reminders` trước khi xoá file chương trình).
import type { Session } from 'electron'
import type { UninstallChoices } from '../shared/types'
import type { CharacterImporter } from './CharacterImporter'
import { DEFAULT_SETTINGS } from './config/schema'
import type { ConfigStore } from './ConfigStore'

export const CLEANUP_SWITCH = '--deskpet-cleanup='

const KEYS = ['characters', 'reminders', 'settings', 'cache'] as const satisfies readonly (keyof UninstallChoices)[]

export function noChoices(): UninstallChoices {
  return { characters: false, reminders: false, settings: false, cache: false }
}

export function allChosen(choices: UninstallChoices): boolean {
  return KEYS.every((k) => choices[k])
}

/** Đọc `--deskpet-cleanup=a,b` trong argv; null khi không có công tắc này. Tên lạ bị bỏ qua. */
export function parseCleanupArg(argv: readonly string[]): UninstallChoices | null {
  const arg = argv.find((a) => a.startsWith(CLEANUP_SWITCH))
  if (arg === undefined) return null
  const names = arg.slice(CLEANUP_SWITCH.length).split(',').map((s) => s.trim())
  const choices = noChoices()
  for (const k of KEYS) choices[k] = names.includes(k)
  return choices
}

export interface CleanupDeps {
  store: ConfigStore
  importer: CharacterImporter
  session: Session
}

export async function clearUserData(choices: UninstallChoices, { store, importer, session }: CleanupDeps): Promise<void> {
  if (choices.characters) {
    for (const c of store.get().characters) {
      if (store.removeCharacter(c.id)) await importer.removeFiles(c.id)
    }
  }
  if (choices.reminders) for (const r of store.get().reminders) store.removeReminder(r.id)
  if (choices.settings) {
    store.updateSettings(structuredClone(DEFAULT_SETTINGS))
    store.setPomodoro(null)
  }
  if (choices.cache) {
    await session.clearCache()
    await session.clearCodeCaches({})
    await session.clearStorageData({ storages: ['localstorage', 'cachestorage', 'shadercache', 'serviceworkers'] })
  }
}
