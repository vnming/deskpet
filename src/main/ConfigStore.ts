// ConfigStore: nguồn sự thật duy nhất cho cấu hình app.
// Không import Electron: backend lưu trữ được inject vào (electron-store khi chạy thật,
// bộ nhớ khi test).
import { clampScale } from '../shared/constants'
import type { AppConfig, AppSettings, CharacterPatch, CharacterProfile, Point } from '../shared/types'
import { migrate } from './config/migrations'
import { normalizeConfig, parseCharacter, parseSettings } from './config/schema'

export interface StoreBackend {
  read(): unknown
  write(data: AppConfig): void
}

export type ConfigListener = (config: AppConfig) => void

export class ConfigStore {
  private config: AppConfig
  private readonly listeners = new Set<ConfigListener>()
  /** true nếu file cấu hình thuộc version mới hơn app: chỉ đọc, không ghi đè. */
  readonly readOnly: boolean

  constructor(private readonly backend: StoreBackend) {
    const { data, fromFuture } = migrate(backend.read())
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

  getActiveCharacter(): CharacterProfile | undefined {
    const id = this.config.activeCharacterId
    return id ? this.getCharacter(id) : undefined
  }

  addCharacter(profile: CharacterProfile, makeActive = true): CharacterProfile {
    const parsed = parseCharacter(profile)
    if (!parsed) throw new Error('Hồ sơ nhân vật không hợp lệ')
    if (this.config.characters.some((c) => c.id === parsed.id)) {
      throw new Error(`Nhân vật ${parsed.id} đã tồn tại`)
    }
    this.mutate((cfg) => {
      cfg.characters.push(parsed)
      if (makeActive || !cfg.activeCharacterId) cfg.activeCharacterId = parsed.id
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

    const parsed = parseCharacter(next)
    if (!parsed) throw new Error('Dữ liệu cập nhật không hợp lệ')
    this.mutate((cfg) => {
      cfg.characters[index] = parsed
    })
    return structuredClone(parsed)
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
      if (cfg.activeCharacterId === id) cfg.activeCharacterId = cfg.characters[0]?.id ?? null
    })
    return true
  }

  setActiveCharacter(id: string): void {
    if (!this.config.characters.some((c) => c.id === id)) throw new Error(`Không tìm thấy nhân vật ${id}`)
    if (this.config.activeCharacterId === id) return
    this.mutate((cfg) => {
      cfg.activeCharacterId = id
    })
  }

  updateSettings(patch: Partial<AppSettings>): AppSettings {
    const next = parseSettings({ ...this.config.settings, ...patch })
    const changed = (Object.keys(next) as (keyof AppSettings)[]).some((k) => next[k] !== this.config.settings[k])
    if (changed) {
      this.mutate((cfg) => {
        cfg.settings = next
      })
    }
    return { ...this.config.settings }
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
  constructor(public data: unknown = undefined) {}
  read(): unknown {
    return structuredClone(this.data)
  }
  write(data: AppConfig): void {
    this.writes++
    this.data = structuredClone(data)
  }
}
