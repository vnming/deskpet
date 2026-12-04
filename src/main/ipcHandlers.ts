// Đăng ký toàn bộ IPC handler. Mỗi kênh kiểm tra:
//  1. Người gửi đúng loại cửa sổ (pet chỉ gọi kênh pet, settings chỉ gọi kênh settings).
//  2. Dữ liệu đầu vào đúng kiểu (renderer không được tin tưởng tuyệt đối).
import { ipcMain, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { REMINDER_INTERVAL_MAX, REMINDER_INTERVAL_MIN, THEME_ACCENTS, THEME_MODES } from '../shared/constants'
import { IPC, type AppInfo, type ImageEditResult, type InvokeChannel, type InvokeMap, type SendChannel, type SendMap } from '../shared/ipc'
import type { AppSettings, CharacterProfile, LedgeStatus, SettingsPatch, UninstallChoices } from '../shared/types'
import { ImportError, type CharacterImporter } from './CharacterImporter'
import type { ConfigStore } from './ConfigStore'
import type { PetManager } from './PetManager'
import type { ReminderService } from './ReminderService'
import type { SettingsWindow } from './SettingsWindow'

export interface IpcDeps {
  store: ConfigStore
  pets: PetManager
  settingsWindow: SettingsWindow
  importer: CharacterImporter
  appInfo: AppInfo
  getLedgeStatus(): LedgeStatus
  reminders: ReminderService
  applySettings(patch: SettingsPatch): AppSettings
  removeCharacter(id: string): Promise<void>
  uninstall(choices: UninstallChoices): Promise<{ ok: true } | { ok: false; error: string }>
}

type Guard = (senderId: number) => boolean

function handle<C extends InvokeChannel>(
  channel: C,
  guard: Guard,
  fn: (req: unknown, event: IpcMainInvokeEvent) => Promise<InvokeMap[C]['res']> | InvokeMap[C]['res']
): void {
  ipcMain.handle(channel, (event, req: unknown) => {
    if (!guard(event.sender.id)) throw new Error(`IPC ${channel}: người gửi không hợp lệ`)
    return fn(req, event)
  })
}

function on<C extends SendChannel>(
  channel: C,
  guard: Guard,
  fn: (payload: SendMap[C], event: IpcMainEvent) => void,
  schema: z.ZodType<SendMap[C]>
): void {
  ipcMain.on(channel, (event, raw: unknown) => {
    if (!guard(event.sender.id)) return
    const parsed = schema.safeParse(raw)
    if (parsed.success) fn(parsed.data, event)
  })
}

const IdReq = z.object({ id: z.string().min(1).max(100) })
const SaveImageReq = z.object({
  id: z.string().min(1).max(100),
  png: z.custom<Uint8Array>((v) => v instanceof Uint8Array, 'png phải là Uint8Array')
})
const DialogueLines = z.array(z.string().max(1000)).max(200)
const PatchReq = z.object({
  id: z.string().min(1).max(100),
  patch: z
    .object({
      name: z.string().max(200),
      scale: z.number().finite(),
      flipped: z.boolean(),
      anchor: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }),
      dialogue: z.object({
        idle: DialogueLines,
        click: DialogueLines,
        drag: DialogueLines,
        morning: DialogueLines
      })
        .partial()
        .strict(),
      sheet: z
        .object({
          columns: z.number().int().min(1).max(64),
          rows: z.number().int().min(1).max(64),
          frameCount: z.number().int().min(1).max(4096),
          fps: z.number().min(1).max(60)
        })
        .strict()
        .nullable()
    })
    .partial()
    .strict()
})
// Chỉ kiểm tra kiểu ở đây; giới hạn giá trị do ConfigStore/schema đảm nhiệm.
const SettingsReq = z
  .object({
    themeMode: z.enum(THEME_MODES),
    themeAccent: z.enum(THEME_ACCENTS),
    autoStart: z.boolean(),
    petVisible: z.boolean(),
    wanderEnabled: z.boolean(),
    walkSpeed: z.number().finite(),
    sleepAfterMinutes: z.number().int().min(0).max(24 * 60),
    bubble: z
      .object({
        fontFamily: z.string().max(64),
        fontSize: z.number().finite(),
        textColor: z.string().max(16),
        backgroundColor: z.string().max(16),
        durationSeconds: z.number().finite(),
        typingSpeed: z.number().finite()
      })
      .partial()
      .strict(),
    chatIntervalMinutes: z.number().int().min(0).max(24 * 60),
    soundVolume: z.number().finite(),
    pomodoro: z
      .object({
        workMinutes: z.number().finite(),
        shortBreakMinutes: z.number().finite(),
        longBreakMinutes: z.number().finite(),
        cyclesBeforeLongBreak: z.number().finite()
      })
      .partial()
      .strict(),
    doNotDisturbUntil: z.number().nullable(),
    autoHideFullscreen: z.boolean(),
    walkOnWindows: z.boolean(),
    autoClimb: z.boolean(),
    running: z.boolean(),
    autoFly: z.boolean(),
    autoFlip: z.boolean(),
    crossDisplays: z.boolean(),
    wrapDisplays: z.boolean()
  })
  .partial()
  .strict()
const ReminderInputReq = z
  .object({
    text: z.string().trim().min(1).max(300),
    enabled: z.boolean(),
    repeat: z.enum(['once', 'daily', 'weekly', 'hourly', 'interval']),
    date: z.string().max(10),
    time: z.string().max(5),
    weekdays: z.array(z.number().int().min(0).max(6)).max(7),
    intervalMinutes: z.number().int().min(REMINDER_INTERVAL_MIN).max(REMINDER_INTERVAL_MAX),
    sound: z.boolean(),
    notify: z.boolean()
  })
  .strict()
const SaveReminderReq = z.object({ id: z.string().min(1).max(100).nullable(), input: ReminderInputReq })
const PreviewSpeechReq = z.union([
  z.object({ text: z.string().min(1).max(300) }).strict(),
  z.object({ group: z.enum(['idle', 'click', 'drag', 'morning']) }).strict()
])
const UninstallReq = z
  .object({ characters: z.boolean(), reminders: z.boolean(), settings: z.boolean(), cache: z.boolean() })
  .strict()
const PomodoroReq = z.object({ action: z.enum(['start', 'stop', 'skip']) })
const PetInputReq = z.discriminatedUnion('type', [
  z.object({ type: z.literal('dragStart') }),
  z.object({ type: z.literal('dragEnd') }),
  z.object({ type: z.literal('click') }),
  z.object({ type: z.literal('contextMenu') })
])

export function registerIpcHandlers(deps: IpcDeps): void {
  const { store, pets, settingsWindow, importer } = deps
  const fromPet: Guard = (id) => pets.findByWebContentsId(id) !== undefined
  const fromSettings: Guard = (id) => settingsWindow.isSender(id)

  // ----- Pet -----
  handle(IPC.petGetView, fromPet, (_req, event) => pets.findByWebContentsId(event.sender.id)?.getView() ?? null)

  on(
    IPC.petSetIgnoreMouse,
    fromPet,
    ({ ignore }, event) => pets.findByWebContentsId(event.sender.id)?.setIgnoreMouse(ignore),
    z.object({ ignore: z.boolean() })
  )

  on(IPC.petInput, fromPet, (input, event) => pets.handleInput(event.sender.id, input), PetInputReq)

  on(
    IPC.petBubbleReady,
    fromPet,
    ({ id, width, height }, event) => pets.bubbleReady(event.sender.id, id, { width, height }),
    z.object({
      id: z.number().int(),
      width: z.number().finite().min(1).max(2000),
      height: z.number().finite().min(1).max(2000)
    })
  )

  on(
    IPC.petBubbleClosed,
    fromPet,
    ({ id, reason }, event) => pets.bubbleClosed(event.sender.id, id, reason),
    z.object({ id: z.number().int(), reason: z.enum(['timeout', 'dismiss', 'done', 'snooze']) })
  )

  // ----- Settings -----
  handle(IPC.settingsGetConfig, fromSettings, () => store.get())
  handle(IPC.settingsGetAppInfo, fromSettings, () => deps.appInfo)
  handle(IPC.settingsUninstall, fromSettings, (req) => deps.uninstall(UninstallReq.parse(req)))
  handle(IPC.settingsGetLedgeStatus, fromSettings, () => deps.getLedgeStatus())

  handle(IPC.settingsImportCharacter, fromSettings, async () => {
    const result = await importer.pickAndImport(settingsWindow.window)
    if (result.ok) store.addCharacter(result.character, true)
    return result
  })

  handle(IPC.settingsImportCharacterPath, fromSettings, async (req) => {
    const { path } = z.object({ path: z.string().min(1).max(2048) }).parse(req)
    const result = await importer.importPath(path)
    if (result.ok) store.addCharacter(result.character, true)
    return result
  })

  const editImage = async (
    id: string,
    task: (profile: CharacterProfile) => Promise<{ imageFile: string; originalImageFile: string | null }>
  ): Promise<ImageEditResult> => {
    const profile = store.get().characters.find((c) => c.id === id)
    if (!profile) return { ok: false, error: 'Không tìm thấy nhân vật.' }
    try {
      const { imageFile, originalImageFile } = await task(profile)
      return { ok: true, character: store.setCharacterImage(id, imageFile, originalImageFile) }
    } catch (err) {
      if (!(err instanceof ImportError)) console.error('[image]', err)
      return { ok: false, error: err instanceof ImportError ? err.message : 'Không lưu được ảnh.' }
    }
  }

  handle(IPC.settingsSaveProcessedImage, fromSettings, (req) => {
    const { id, png } = SaveImageReq.parse(req)
    return editImage(id, (profile) => importer.saveProcessedImage(profile, png))
  })

  handle(IPC.settingsRestoreOriginalImage, fromSettings, (req) =>
    editImage(IdReq.parse(req).id, (profile) => importer.restoreOriginal(profile))
  )

  handle(IPC.settingsRemoveCharacter, fromSettings, async (req) => {
    await deps.removeCharacter(IdReq.parse(req).id)
  })

  handle(IPC.settingsSetShown, fromSettings, (req) => {
    const { id, shown } = z.object({ id: z.string().min(1).max(100), shown: z.boolean() }).parse(req)
    return store.setCharacterShown(id, shown)
  })

  handle(IPC.settingsMakePrimary, fromSettings, (req) => {
    store.makePrimaryCharacter(IdReq.parse(req).id)
  })

  handle(IPC.settingsUpdateCharacter, fromSettings, (req) => {
    const { id, patch } = PatchReq.parse(req)
    return store.updateCharacter(id, patch)
  })

  handle(IPC.settingsUpdateSettings, fromSettings, (req) => deps.applySettings(SettingsReq.parse(req)))

  handle(IPC.settingsPreviewSpeech, fromSettings, (req) => {
    const request = PreviewSpeechReq.parse(req)
    return 'text' in request ? pets.say(request.text) : pets.speakGroup(request.group)
  })

  handle(IPC.settingsSaveReminder, fromSettings, (req) => {
    const { id, input } = SaveReminderReq.parse(req)
    const now = Date.now()
    const saved = id ? store.updateReminder(id, input, now) : store.addReminder(input, randomUUID(), now)
    deps.reminders.check()
    return saved
  })

  handle(IPC.settingsDeleteReminder, fromSettings, (req) => {
    store.removeReminder(IdReq.parse(req).id)
  })

  handle(IPC.settingsTestReminder, fromSettings, (req) => {
    deps.reminders.test(IdReq.parse(req).id)
  })

  handle(IPC.settingsPomodoro, fromSettings, (req) => {
    const { action } = PomodoroReq.parse(req)
    if (action === 'start') deps.reminders.pomodoroStart()
    else if (action === 'stop') deps.reminders.pomodoroStop()
    else deps.reminders.pomodoroSkip()
  })

  on(
    IPC.settingsPreviewScale,
    fromSettings,
    ({ id, scale }) => pets.previewScale(id, scale),
    z.object({ id: z.string().min(1).max(100), scale: z.number().finite().min(0.1).max(3) })
  )
}
