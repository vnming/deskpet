// Định nghĩa kiểu cho toàn bộ IPC giữa main <-> renderer.
// Mọi kênh đều khai báo ở đây để main, preload và renderer dùng chung một nguồn sự thật.
import type { AppConfig, AppSettings, CharacterPatch, CharacterProfile, PetViewModel } from './types'

export const IPC = {
  // pet -> main
  petGetView: 'pet:get-view',
  petSetIgnoreMouse: 'pet:set-ignore-mouse',
  petInput: 'pet:input',
  // main -> pet
  petViewChanged: 'pet:view-changed',
  petEffect: 'pet:effect',

  // settings -> main
  settingsGetConfig: 'settings:get-config',
  settingsGetAppInfo: 'settings:get-app-info',
  settingsImportCharacter: 'settings:import-character',
  settingsRemoveCharacter: 'settings:remove-character',
  settingsSetActive: 'settings:set-active',
  settingsUpdateCharacter: 'settings:update-character',
  settingsPreviewScale: 'settings:preview-scale',
  settingsUpdateSettings: 'settings:update-settings',
  // main -> settings
  settingsConfigChanged: 'settings:config-changed'
} as const

/** Kênh request/response (ipcRenderer.invoke / ipcMain.handle). */
export interface InvokeMap {
  [IPC.petGetView]: { req: void; res: PetViewModel | null }
  [IPC.settingsGetConfig]: { req: void; res: AppConfig }
  [IPC.settingsGetAppInfo]: { req: void; res: AppInfo }
  [IPC.settingsImportCharacter]: { req: void; res: ImportResult }
  [IPC.settingsRemoveCharacter]: { req: { id: string }; res: void }
  [IPC.settingsSetActive]: { req: { id: string }; res: void }
  [IPC.settingsUpdateCharacter]: { req: { id: string; patch: CharacterPatch }; res: CharacterProfile }
  [IPC.settingsUpdateSettings]: { req: Partial<AppSettings>; res: AppSettings }
}

/** Kênh một chiều renderer -> main (ipcRenderer.send / ipcMain.on). */
export interface SendMap {
  [IPC.petSetIgnoreMouse]: { ignore: boolean }
  [IPC.petInput]: PetInput
  [IPC.settingsPreviewScale]: { id: string; scale: number }
}

/** Sự kiện main -> renderer (webContents.send / ipcRenderer.on). */
export interface EventMap {
  [IPC.petViewChanged]: PetViewModel
  [IPC.petEffect]: PetEffect
  [IPC.settingsConfigChanged]: AppConfig
}

/** Thao tác chuột trên nhân vật, renderer gửi lên main. */
export type PetInput =
  | { type: 'dragStart' }
  | { type: 'dragEnd' }
  | { type: 'click' }
  | { type: 'contextMenu' }

/** Hiệu ứng một lần (không phải trạng thái kéo dài), main gửi xuống renderer. */
export type PetEffect = { type: 'landed'; speed: number } | { type: 'talk' }

export interface AppInfo {
  version: string
  /** false khi chạy dev: auto-start không đăng ký thật với Windows. */
  autoStartSupported: boolean
}

export type ImportResult =
  | { ok: true; character: CharacterProfile }
  | { ok: false; canceled: true }
  | { ok: false; canceled: false; error: string }

export type InvokeChannel = keyof InvokeMap
export type SendChannel = keyof SendMap
export type EventChannel = keyof EventMap
