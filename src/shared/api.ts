// API mà preload expose ra renderer qua contextBridge.
import type { AppInfo, ImportResult, PetEffect, PetInput } from './ipc'
import type { AppConfig, AppSettings, CharacterPatch, CharacterProfile, PetViewModel } from './types'

export type Unsubscribe = () => void

export interface PetApi {
  getView(): Promise<PetViewModel | null>
  setIgnoreMouse(ignore: boolean): void
  sendInput(input: PetInput): void
  onEffect(cb: (effect: PetEffect) => void): Unsubscribe
  onViewChanged(cb: (view: PetViewModel) => void): Unsubscribe
}

export interface SettingsApi {
  getConfig(): Promise<AppConfig>
  getAppInfo(): Promise<AppInfo>
  importCharacter(): Promise<ImportResult>
  removeCharacter(id: string): Promise<void>
  setActive(id: string): Promise<void>
  updateCharacter(id: string, patch: CharacterPatch): Promise<CharacterProfile>
  previewScale(id: string, scale: number): void
  updateSettings(patch: Partial<AppSettings>): Promise<AppSettings>
  onConfigChanged(cb: (config: AppConfig) => void): Unsubscribe
}
