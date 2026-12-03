// API mà preload expose ra renderer qua contextBridge.
import type { AppInfo, ImageEditResult, ImportResult, PetEffect, PetInput, PreviewSpeech } from './ipc'
import type {
  AppConfig,
  AppSettings,
  BubbleCloseReason,
  CharacterPatch,
  CharacterProfile,
  LedgeStatus,
  PetLayout,
  PetViewModel,
  Reminder,
  ReminderInput,
  SettingsPatch,
  SpeechRequest,
  UninstallChoices
} from './types'

export type Unsubscribe = () => void

export interface PetApi {
  getView(): Promise<PetViewModel | null>
  setIgnoreMouse(ignore: boolean): void
  sendInput(input: PetInput): void
  /** Báo kích thước bong bóng đã đo, để main nới cửa sổ. */
  bubbleReady(id: number, width: number, height: number): void
  bubbleClosed(id: number, reason: BubbleCloseReason): void
  onEffect(cb: (effect: PetEffect) => void): Unsubscribe
  onViewChanged(cb: (view: PetViewModel) => void): Unsubscribe
  onSay(cb: (speech: SpeechRequest) => void): Unsubscribe
  onLayout(cb: (layout: PetLayout) => void): Unsubscribe
}

export interface SettingsApi {
  getConfig(): Promise<AppConfig>
  getAppInfo(): Promise<AppInfo>
  getLedgeStatus(): Promise<LedgeStatus>
  importCharacter(): Promise<ImportResult>
  /** Import file ảnh được kéo-thả vào cửa sổ. */
  importCharacterFile(file: File): Promise<ImportResult>
  /** Lưu ảnh PNG đã bỏ nền làm ảnh của nhân vật (giữ ảnh gốc để khôi phục). */
  saveProcessedImage(id: string, png: Uint8Array): Promise<ImageEditResult>
  restoreOriginalImage(id: string): Promise<ImageEditResult>
  /** Mở trình gỡ cài đặt của Windows rồi thoát DeskPet. */
  uninstall(choices: UninstallChoices): Promise<{ ok: true } | { ok: false; error: string }>
  removeCharacter(id: string): Promise<void>
  setShown(id: string, shown: boolean): Promise<boolean>
  makePrimary(id: string): Promise<void>
  updateCharacter(id: string, patch: CharacterPatch): Promise<CharacterProfile>
  previewScale(id: string, scale: number): void
  updateSettings(patch: SettingsPatch): Promise<AppSettings>
  previewSpeech(request: PreviewSpeech): Promise<boolean>
  saveReminder(id: string | null, input: ReminderInput): Promise<Reminder>
  deleteReminder(id: string): Promise<void>
  testReminder(id: string): Promise<void>
  pomodoro(action: 'start' | 'stop' | 'skip'): Promise<void>
  onConfigChanged(cb: (config: AppConfig) => void): Unsubscribe
}
