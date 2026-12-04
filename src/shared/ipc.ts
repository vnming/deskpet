// Định nghĩa kiểu cho toàn bộ IPC giữa main <-> renderer.
// Mọi kênh đều khai báo ở đây để main, preload và renderer dùng chung một nguồn sự thật.
import type {
  AppConfig,
  AppSettings,
  BubbleCloseReason,
  CharacterPatch,
  CharacterProfile,
  DialogueGroup,
  LedgeStatus,
  PetLayout,
  PetViewModel,
  Reminder,
  ReminderInput,
  SettingsPatch,
  SpeechRequest,
  UninstallChoices
} from './types'

export const IPC = {
  // pet -> main
  petGetView: 'pet:get-view',
  petSetIgnoreMouse: 'pet:set-ignore-mouse',
  petInput: 'pet:input',
  petBubbleReady: 'pet:bubble-ready',
  petBubbleClosed: 'pet:bubble-closed',
  // main -> pet
  petViewChanged: 'pet:view-changed',
  petEffect: 'pet:effect',
  petSay: 'pet:say',
  petLayout: 'pet:layout',

  // settings -> main
  settingsGetConfig: 'settings:get-config',
  settingsGetAppInfo: 'settings:get-app-info',
  settingsGetLedgeStatus: 'settings:get-ledge-status',
  settingsImportCharacter: 'settings:import-character',
  settingsImportCharacterPath: 'settings:import-character-path',
  settingsUninstall: 'settings:uninstall',
  settingsSaveProcessedImage: 'settings:save-processed-image',
  settingsRestoreOriginalImage: 'settings:restore-original-image',
  settingsRemoveCharacter: 'settings:remove-character',
  settingsSetShown: 'settings:set-shown',
  settingsMakePrimary: 'settings:make-primary',
  settingsUpdateCharacter: 'settings:update-character',
  settingsPreviewScale: 'settings:preview-scale',
  settingsUpdateSettings: 'settings:update-settings',
  settingsPreviewSpeech: 'settings:preview-speech',
  settingsSaveReminder: 'settings:save-reminder',
  settingsDeleteReminder: 'settings:delete-reminder',
  settingsTestReminder: 'settings:test-reminder',
  settingsPomodoro: 'settings:pomodoro',
  // main -> settings
  settingsConfigChanged: 'settings:config-changed'
} as const

/** Kênh request/response (ipcRenderer.invoke / ipcMain.handle). */
export interface InvokeMap {
  [IPC.petGetView]: { req: void; res: PetViewModel | null }
  [IPC.settingsGetConfig]: { req: void; res: AppConfig }
  [IPC.settingsGetAppInfo]: { req: void; res: AppInfo }
  [IPC.settingsGetLedgeStatus]: { req: void; res: LedgeStatus }
  [IPC.settingsImportCharacter]: { req: void; res: ImportResult }
  /** Import từ file được kéo-thả vào Settings (đường dẫn lấy bằng webUtils.getPathForFile ở preload). */
  [IPC.settingsImportCharacterPath]: { req: { path: string }; res: ImportResult }
  /** Lưu ảnh PNG đã bỏ nền (cùng kích thước ảnh gốc) làm ảnh đang dùng của nhân vật. */
  [IPC.settingsSaveProcessedImage]: { req: { id: string; png: Uint8Array }; res: ImageEditResult }
  [IPC.settingsRestoreOriginalImage]: { req: { id: string }; res: ImageEditResult }
  /** Mở trình gỡ cài đặt rồi thoát app. */
  [IPC.settingsUninstall]: { req: UninstallChoices; res: { ok: true } | { ok: false; error: string } }
  [IPC.settingsRemoveCharacter]: { req: { id: string }; res: void }
  /** Trả về false nếu đã đủ số nhân vật hiện tối đa. */
  [IPC.settingsSetShown]: { req: { id: string; shown: boolean }; res: boolean }
  [IPC.settingsMakePrimary]: { req: { id: string }; res: void }
  [IPC.settingsUpdateCharacter]: { req: { id: string; patch: CharacterPatch }; res: CharacterProfile }
  [IPC.settingsUpdateSettings]: { req: SettingsPatch; res: AppSettings }
  /** Trả về false nếu không có nhân vật nào đang hiện để nói. */
  [IPC.settingsPreviewSpeech]: { req: PreviewSpeech; res: boolean }
  /** id = null: tạo mới. */
  [IPC.settingsSaveReminder]: { req: { id: string | null; input: ReminderInput }; res: Reminder }
  [IPC.settingsDeleteReminder]: { req: { id: string }; res: void }
  [IPC.settingsTestReminder]: { req: { id: string }; res: void }
  [IPC.settingsPomodoro]: { req: { action: 'start' | 'stop' | 'skip' }; res: void }
}

/** Kênh một chiều renderer -> main (ipcRenderer.send / ipcMain.on). */
export interface SendMap {
  [IPC.petSetIgnoreMouse]: { ignore: boolean }
  [IPC.petInput]: PetInput
  [IPC.petBubbleReady]: { id: number; width: number; height: number }
  [IPC.petBubbleClosed]: { id: number; reason: BubbleCloseReason }
  [IPC.settingsPreviewScale]: { id: string; scale: number }
}

/** Sự kiện main -> renderer (webContents.send / ipcRenderer.on). */
export interface EventMap {
  [IPC.petViewChanged]: PetViewModel
  [IPC.petEffect]: PetEffect
  [IPC.petSay]: SpeechRequest
  [IPC.petLayout]: PetLayout
  [IPC.settingsConfigChanged]: AppConfig
}

/** Thao tác chuột trên nhân vật, renderer gửi lên main. */
export type PetInput =
  | { type: 'dragStart' }
  | { type: 'dragEnd' }
  | { type: 'click' }
  | { type: 'contextMenu' }

/** Hiệu ứng một lần (không phải trạng thái kéo dài), main gửi xuống renderer. */
export type PetEffect =
  | { type: 'landed'; speed: number }
  | { type: 'talk' }
  /** Lộn một vòng: xoay ảnh 360° theo hướng `direction` (1 = sang phải) trong `durationMs`. */
  | { type: 'flip'; direction: 1 | -1; durationMs: number }
  /** Main vừa đặt lại chế độ chuột xuyên (ẩn tạm/hiện lại): renderer phải đồng bộ trạng thái. */
  | { type: 'resetMouse' }

/** Xem thử lời thoại từ Settings: một câu cụ thể, hoặc câu ngẫu nhiên trong một nhóm. */
export type PreviewSpeech = { text: string } | { group: DialogueGroup }

export interface AppInfo {
  version: string
  /** false khi chạy dev: auto-start không đăng ký thật với Windows. */
  autoStartSupported: boolean
  /** true khi là bản đã cài bằng bộ cài (có trình gỡ cài đặt). */
  uninstallSupported: boolean
}

export type ImportResult =
  | { ok: true; character: CharacterProfile }
  | { ok: false; canceled: true }
  | { ok: false; canceled: false; error: string }

export type ImageEditResult = { ok: true; character: CharacterProfile } | { ok: false; error: string }

export type InvokeChannel = keyof InvokeMap
export type SendChannel = keyof SendMap
export type EventChannel = keyof EventMap
