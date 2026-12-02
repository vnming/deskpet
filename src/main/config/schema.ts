// Schema cấu hình (zod) + chuẩn hoá. Thuần TypeScript, không phụ thuộc Electron để test được.
// Nguyên tắc: dữ liệu hỏng KHÔNG làm app crash. Trường sai -> giá trị mặc định,
// nhân vật hỏng -> bị loại bỏ, phần còn lại giữ nguyên.
import { z } from 'zod'
import { WALK_SPEED_MAX, WALK_SPEED_MIN, clampScale } from '../../shared/constants'
import type { AppConfig, AppSettings, CharacterProfile } from '../../shared/types'

export const CONFIG_VERSION = 1

export const DEFAULT_ANCHOR = { x: 0.5, y: 1 } as const

export const DEFAULT_SETTINGS: AppSettings = {
  autoStart: false,
  petVisible: true,
  wanderEnabled: true,
  walkSpeed: 60,
  sleepAfterMinutes: 5
}

const unit = z.number().min(0).max(1)

const PointSchema = z.object({ x: z.number(), y: z.number() })

const CharacterSchema = z.object({
  id: z.string().min(1),
  name: z.string().catch('Nhân vật'),
  imageFile: z.string().min(1),
  naturalWidth: z.number().int().positive(),
  naturalHeight: z.number().int().positive(),
  scale: z.number().catch(1).transform(clampScale),
  flipped: z.boolean().catch(false),
  anchor: z.object({ x: unit, y: unit }).catch({ ...DEFAULT_ANCHOR }),
  position: PointSchema.nullable().catch(null),
  createdAt: z.number().catch(0)
})

const SettingsSchema = z
  .object({
    autoStart: z.boolean().catch(DEFAULT_SETTINGS.autoStart),
    petVisible: z.boolean().catch(DEFAULT_SETTINGS.petVisible),
    wanderEnabled: z.boolean().catch(DEFAULT_SETTINGS.wanderEnabled),
    walkSpeed: z
      .number()
      .catch(DEFAULT_SETTINGS.walkSpeed)
      .transform((v) => Math.min(WALK_SPEED_MAX, Math.max(WALK_SPEED_MIN, Math.round(v)))),
    sleepAfterMinutes: z.number().int().min(0).max(24 * 60).catch(DEFAULT_SETTINGS.sleepAfterMinutes)
  })
  .catch({ ...DEFAULT_SETTINGS })

export function createDefaultConfig(): AppConfig {
  return {
    version: CONFIG_VERSION,
    activeCharacterId: null,
    characters: [],
    settings: { ...DEFAULT_SETTINGS }
  }
}

/** Chuẩn hoá cài đặt chung: trường sai về mặc định, số bị giới hạn trong khoảng hợp lệ. */
export function parseSettings(raw: unknown): AppSettings {
  return SettingsSchema.parse(raw)
}

/** Kiểm tra một hồ sơ nhân vật. Trả về null nếu hỏng không cứu được. */
export function parseCharacter(raw: unknown): CharacterProfile | null {
  const result = CharacterSchema.safeParse(raw)
  return result.success ? result.data : null
}

/**
 * Chuẩn hoá dữ liệu đã migrate về đúng AppConfig.
 * Đầu vào phải ở version hiện tại (gọi migrate() trước).
 */
export function normalizeConfig(raw: unknown): AppConfig {
  const obj = isRecord(raw) ? raw : {}

  const characters: CharacterProfile[] = []
  const seen = new Set<string>()
  for (const item of Array.isArray(obj.characters) ? obj.characters : []) {
    const character = parseCharacter(item)
    if (character && !seen.has(character.id)) {
      seen.add(character.id)
      characters.push(character)
    }
  }

  const requestedActive = typeof obj.activeCharacterId === 'string' ? obj.activeCharacterId : null
  const activeCharacterId =
    requestedActive && seen.has(requestedActive) ? requestedActive : (characters[0]?.id ?? null)

  return {
    version: CONFIG_VERSION,
    activeCharacterId,
    characters,
    settings: SettingsSchema.parse(obj.settings)
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
