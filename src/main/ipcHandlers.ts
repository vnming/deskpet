// Đăng ký toàn bộ IPC handler. Mỗi kênh kiểm tra:
//  1. Người gửi đúng loại cửa sổ (pet chỉ gọi kênh pet, settings chỉ gọi kênh settings).
//  2. Dữ liệu đầu vào đúng kiểu (renderer không được tin tưởng tuyệt đối).
import { ipcMain, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import { z } from 'zod'
import { IPC, type AppInfo, type InvokeChannel, type InvokeMap, type SendChannel, type SendMap } from '../shared/ipc'
import type { AppSettings } from '../shared/types'
import type { CharacterImporter } from './CharacterImporter'
import type { ConfigStore } from './ConfigStore'
import type { PetManager } from './PetManager'
import type { SettingsWindow } from './SettingsWindow'

export interface IpcDeps {
  store: ConfigStore
  pets: PetManager
  settingsWindow: SettingsWindow
  importer: CharacterImporter
  appInfo: AppInfo
  applySettings(patch: Partial<AppSettings>): AppSettings
  removeCharacter(id: string): Promise<void>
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
const PatchReq = z.object({
  id: z.string().min(1).max(100),
  patch: z
    .object({
      name: z.string().max(200),
      scale: z.number().finite(),
      flipped: z.boolean(),
      anchor: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) })
    })
    .partial()
    .strict()
})
// Chỉ kiểm tra kiểu ở đây; giới hạn giá trị do ConfigStore/schema đảm nhiệm.
const SettingsReq = z
  .object({
    autoStart: z.boolean(),
    petVisible: z.boolean(),
    wanderEnabled: z.boolean(),
    walkSpeed: z.number().finite(),
    sleepAfterMinutes: z.number().int().min(0).max(24 * 60)
  })
  .partial()
  .strict()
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

  // ----- Settings -----
  handle(IPC.settingsGetConfig, fromSettings, () => store.get())
  handle(IPC.settingsGetAppInfo, fromSettings, () => deps.appInfo)

  handle(IPC.settingsImportCharacter, fromSettings, async () => {
    const result = await importer.pickAndImport(settingsWindow.window)
    if (result.ok) store.addCharacter(result.character, true)
    return result
  })

  handle(IPC.settingsRemoveCharacter, fromSettings, async (req) => {
    await deps.removeCharacter(IdReq.parse(req).id)
  })

  handle(IPC.settingsSetActive, fromSettings, (req) => {
    store.setActiveCharacter(IdReq.parse(req).id)
  })

  handle(IPC.settingsUpdateCharacter, fromSettings, (req) => {
    const { id, patch } = PatchReq.parse(req)
    return store.updateCharacter(id, patch)
  })

  handle(IPC.settingsUpdateSettings, fromSettings, (req) => deps.applySettings(SettingsReq.parse(req)))

  on(
    IPC.settingsPreviewScale,
    fromSettings,
    ({ id, scale }) => pets.previewScale(id, scale),
    z.object({ id: z.string().min(1).max(100), scale: z.number().finite().min(0.1).max(3) })
  )
}
