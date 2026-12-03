// ConfigStore: nguồn sự thật duy nhất cho cấu hình app.
// Không import Electron: backend lưu trữ được inject vào (electron-store khi chạy thật,
// bộ nhớ khi test).
import { MAX_SHOWN_CHARACTERS, clampScale } from '../shared/constants'
import type {
  AppConfig,
  AppSettings,
  CharacterPatch,
  CharacterProfile,
  Point,
  PomodoroState,
  Reminder,
  ReminderInput,
  SettingsPatch
} from '../shared/types'
import { migrate } from './config/migrations'
import {
  CONFIG_VERSION,
  normalizeConfig,
  parseCharacter,
  parsePomodoroState,
  parseReminder,
  parseSettings
} from './config/schema'

export interface StoreBackend {
  read(): unknown
  write(data: AppConfig): void
  /** Lưu bản sao dữ liệu cũ trước khi migrate (không bắt buộc). */
  backup?(raw: unknown, fromVersion: number): void
}

export type ConfigListener = (config: AppConfig) => void

export class ConfigStore {
  private config: AppConfig
  private readonly listeners = new Set<ConfigListener>()
  /** true nếu file cấu hình thuộc version mới hơn app: chỉ đọc, không ghi đè. */
  readonly readOnly: boolean

  constructor(private readonly backend: StoreBackend) {
    const raw = backend.read()
    const { data, fromVersion, fromFuture } = migrate(raw)
    if (fromVersion > 0 && fromVersion < CONFIG_VERSION) {
      try {
        backend.backup?.(raw, fromVersion)
      } catch (err) {
        console.warn('[config] Không sao lưu được cấu hình cũ trước khi migrate:', err)
      }
    }
    this.config = normalizeConfig(data)
    this.readOnly = fromFuture
    // Không ghi đè file của version mới hơn để tránh mất dữ liệu khi người dùng hạ cấp app.
    if (!this.readOnly) this.backend.write(this.config)
  }

  /** Bản sao sâu của cấu hình hiện tại. */
  get(): AppConfig {
    return structuredClone(this.config)
  }

  getCharacter(id: string): CharacterProfile | undefined {
    const character = this.config.characters.find((c) => c.id === id)
    return character ? structuredClone(character) : undefined
  }

  /** Các nhân vật đang hiện, theo thứ tự (nhân vật đầu là nhân vật chính). */
  getShownCharacters(): CharacterProfile[] {
    return this.config.shownCharacterIds
      .map((id) => this.config.characters.find((c) => c.id === id))
      .filter((c): c is CharacterProfile => c !== undefined)
      .map((c) => structuredClone(c))
  }

  /** Thêm nhân vật; `show` = hiện luôn (nếu chưa đủ số lượng tối đa). */
  addCharacter(profile: CharacterProfile, show = true): CharacterProfile {
    const parsed = parseCharacter(profile)
    if (!parsed) throw new Error('Hồ sơ nhân vật không hợp lệ')
    if (this.config.characters.some((c) => c.id === parsed.id)) {
      throw new Error(`Nhân vật ${parsed.id} đã tồn tại`)
    }
    this.mutate((cfg) => {
      cfg.characters.push(parsed)
      if (show && cfg.shownCharacterIds.length < MAX_SHOWN_CHARACTERS) cfg.shownCharacterIds.push(parsed.id)
    })
    return structuredClone(parsed)
  }

  updateCharacter(id: string, patch: CharacterPatch): CharacterProfile {
    const index = this.config.characters.findIndex((c) => c.id === id)
    const current = this.config.characters[index]
    if (!current) throw new Error(`Không tìm thấy nhân vật ${id}`)

    const next: CharacterProfile = { ...current }
    if (patch.name !== undefined) next.name = patch.name.trim().slice(0, 60) || current.name
    if (patch.scale !== undefined) next.scale = clampScale(patch.scale)
    if (patch.flipped !== undefined) next.flipped = patch.flipped
    if (patch.anchor !== undefined) next.anchor = { ...patch.anchor }
    if (patch.dialogue !== undefined) next.dialogue = { ...current.dialogue, ...patch.dialogue }
    if (patch.sheet !== undefined) next.sheet = patch.sheet ? { ...patch.sheet } : null

    const parsed = parseCharacter(next)
    if (!parsed) throw new Error('Dữ liệu cập nhật không hợp lệ')
    this.mutate((cfg) => {
      cfg.characters[index] = parsed
    })
    return structuredClone(parsed)
  }

  /** Đổi file ảnh đang dùng (bỏ nền / khôi phục ảnh gốc). */
  setCharacterImage(id: string, imageFile: string, originalImageFile: string | null): CharacterProfile {
    const index = this.config.characters.findIndex((c) => c.id === id)
    const current = this.config.characters[index]
    if (!current) throw new Error(`Không tìm thấy nhân vật ${id}`)
    const next: CharacterProfile = { ...current, imageFile, originalImageFile }
    this.mutate((cfg) => {
      cfg.characters[index] = next
    })
    return structuredClone(next)
  }

  /** Lưu vị trí điểm neo trên màn hình (DIP). Dùng khi kéo thả / đi lang thang. */
  setCharacterPosition(id: string, position: Point | null): void {
    const index = this.config.characters.findIndex((c) => c.id === id)
    const current = this.config.characters[index]
    if (!current) return
    this.mutate((cfg) => {
      cfg.characters[index] = { ...current, position: position ? { ...position } : null }
    })
  }

  removeCharacter(id: string): boolean {
    if (!this.config.characters.some((c) => c.id === id)) return false
    this.mutate((cfg) => {
      cfg.characters = cfg.characters.filter((c) => c.id !== id)
      cfg.shownCharacterIds = cfg.shownCharacterIds.filter((shownId) => shownId !== id)
    })
    return true
  }

  /**
   * Hiện/ẩn một nhân vật. Trả về false nếu không hiện thêm được vì đã đủ số lượng tối đa.
   */
  setCharacterShown(id: string, shown: boolean): boolean {
    if (!this.config.characters.some((c) => c.id === id)) throw new Error(`Không tìm thấy nhân vật ${id}`)
    const isShown = this.config.shownCharacterIds.includes(id)
    if (shown === isShown) return true
    if (shown && this.config.shownCharacterIds.length >= MAX_SHOWN_CHARACTERS) return false
    this.mutate((cfg) => {
      cfg.shownCharacterIds = shown
        ? [...cfg.shownCharacterIds, id]
        : cfg.shownCharacterIds.filter((shownId) => shownId !== id)
    })
    return true
  }

  /** Đưa nhân vật lên đầu danh sách (thành nhân vật chính), hiện nó nếu đang ẩn. */
  makePrimaryCharacter(id: string): void {
    if (!this.config.characters.some((c) => c.id === id)) throw new Error(`Không tìm thấy nhân vật ${id}`)
    if (this.config.shownCharacterIds[0] === id) return
    this.mutate((cfg) => {
      cfg.shownCharacterIds = [id, ...cfg.shownCharacterIds.filter((shownId) => shownId !== id)].slice(
        0,
        MAX_SHOWN_CHARACTERS
      )
    })
  }

  updateSettings(patch: SettingsPatch): AppSettings {
    const current = this.config.settings
    const next = parseSettings({
      ...current,
      ...patch,
      bubble: { ...current.bubble, ...patch.bubble },
      pomodoro: { ...current.pomodoro, ...patch.pomodoro }
    })
    if (JSON.stringify(next) !== JSON.stringify(current)) {
      this.mutate((cfg) => {
        cfg.settings = next
      })
    }
    return structuredClone(this.config.settings)
  }

  // ---------- Nhắc việc ----------

  getReminder(id: string): Reminder | undefined {
    const reminder = this.config.reminders.find((r) => r.id === id)
    return reminder ? structuredClone(reminder) : undefined
  }

  addReminder(input: ReminderInput, id: string, now: number): Reminder {
    const parsed = parseReminder({ ...input, id, createdAt: now, lastFiredAt: null, snoozedUntil: null })
    if (!parsed) throw new Error('Lời nhắc không hợp lệ')
    if (this.config.reminders.some((r) => r.id === id)) throw new Error(`Lời nhắc ${id} đã tồn tại`)
    this.mutate((cfg) => {
      cfg.reminders.push(parsed)
    })
    return structuredClone(parsed)
  }

  /**
   * Sửa nội dung/lịch của lời nhắc. Đổi lịch thì tính lại từ bây giờ
   * (createdAt = now, bỏ hoãn) để không "bắn" bù các lần đã qua.
   */
  updateReminder(id: string, input: ReminderInput, now: number): Reminder {
    const index = this.config.reminders.findIndex((r) => r.id === id)
    const current = this.config.reminders[index]
    if (!current) throw new Error(`Không tìm thấy lời nhắc ${id}`)
    const scheduleChanged =
      current.repeat !== input.repeat ||
      current.date !== input.date ||
      current.time !== input.time ||
      current.weekdays.join() !== input.weekdays.join() ||
      current.intervalMinutes !== input.intervalMinutes ||
      (!current.enabled && input.enabled)
    const parsed = parseReminder({
      ...current,
      ...input,
      ...(scheduleChanged ? { createdAt: now, lastFiredAt: null, snoozedUntil: null } : {})
    })
    if (!parsed) throw new Error('Lời nhắc không hợp lệ')
    this.mutate((cfg) => {
      cfg.reminders[index] = parsed
    })
    return structuredClone(parsed)
  }

  /** Cập nhật trạng thái chạy (đã nhắc lúc nào, hoãn tới khi nào). */
  setReminderRuntime(id: string, runtime: Partial<Pick<Reminder, 'lastFiredAt' | 'snoozedUntil'>>): void {
    const index = this.config.reminders.findIndex((r) => r.id === id)
    const current = this.config.reminders[index]
    if (!current) return
    this.mutate((cfg) => {
      cfg.reminders[index] = { ...current, ...runtime }
    })
  }

  removeReminder(id: string): boolean {
    if (!this.config.reminders.some((r) => r.id === id)) return false
    this.mutate((cfg) => {
      cfg.reminders = cfg.reminders.filter((r) => r.id !== id)
    })
    return true
  }

  // ---------- Pomodoro ----------

  setPomodoro(state: PomodoroState | null): void {
    const parsed = state ? parsePomodoroState(state) : null
    this.mutate((cfg) => {
      cfg.pomodoro = parsed
    })
  }

  onChange(listener: ConfigListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private mutate(fn: (draft: AppConfig) => void): void {
    const draft = structuredClone(this.config)
    fn(draft)
    this.config = draft
    if (!this.readOnly) this.backend.write(this.config)
    for (const listener of this.listeners) listener(this.get())
  }
}

/** Backend trong bộ nhớ, dùng cho test. */
export class MemoryBackend implements StoreBackend {
  writes = 0
  backups: { raw: unknown; fromVersion: number }[] = []
  constructor(public data: unknown = undefined) {}
  backup(raw: unknown, fromVersion: number): void {
    this.backups.push({ raw: structuredClone(raw), fromVersion })
  }
  read(): unknown {
    return structuredClone(this.data)
  }
  write(data: AppConfig): void {
    this.writes++
    this.data = structuredClone(data)
  }
}
