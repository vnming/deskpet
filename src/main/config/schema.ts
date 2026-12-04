// Schema cấu hình (zod) + chuẩn hoá. Thuần TypeScript, không phụ thuộc Electron để test được.
// Nguyên tắc: dữ liệu hỏng KHÔNG làm app crash. Trường sai -> giá trị mặc định,
// nhân vật/lời nhắc hỏng -> bị loại bỏ, phần còn lại giữ nguyên.
import { z } from 'zod'
import {
  BUBBLE_DURATION_MAX,
  BUBBLE_DURATION_MIN,
  BUBBLE_FONT_SIZE_MAX,
  BUBBLE_FONT_SIZE_MIN,
  DIALOGUE_MAX_LENGTH,
  DIALOGUE_MAX_LINES,
  REMINDER_INTERVAL_MAX,
  REMINDER_INTERVAL_MIN,
  THEME_ACCENTS,
  THEME_MODES,
  TYPING_SPEED_MAX,
  WALK_SPEED_MAX,
  WALK_SPEED_MIN,
  MAX_SHOWN_CHARACTERS,
  clampScale
} from '../../shared/constants'
import type {
  AppConfig,
  AppSettings,
  BubbleStyle,
  CharacterProfile,
  Dialogue,
  PomodoroConfig,
  PomodoroState,
  Reminder
} from '../../shared/types'

export const CONFIG_VERSION = 2

export const DEFAULT_ANCHOR = { x: 0.5, y: 1 } as const

export const DEFAULT_DIALOGUE: Dialogue = {
  idle: [
    'Hôm nay bạn thế nào?',
    'Nhớ uống nước nhé!',
    'Ngồi thẳng lưng nào~',
    'Mình đi dạo một chút đây.',
    'Làm việc chăm chỉ quá ta!',
    'Nghỉ mắt 20 giây đi bạn ơi.'
  ],
  click: ['Ơ, gì thế?', 'Hihi, nhột quá!', 'Bạn gọi mình à?', 'Meo~', 'Có mình ở đây rồi!'],
  drag: ['Á á, thả mình xuống!', 'Bay nè~', 'Chóng mặt quá!'],
  morning: ['Chào buổi sáng! Chúc bạn một ngày tốt lành.', 'Dậy rồi à? Cùng bắt đầu ngày mới nào!']
}

export const DEFAULT_BUBBLE: BubbleStyle = {
  fontFamily: 'Segoe UI',
  fontSize: 14,
  textColor: '#2b2622',
  backgroundColor: '#fffaf2',
  durationSeconds: 4,
  typingSpeed: 30
}

export const DEFAULT_POMODORO: PomodoroConfig = {
  workMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4
}

export const DEFAULT_SETTINGS: AppSettings = {
  themeMode: 'system',
  themeAccent: 'pink',
  autoStart: false,
  petVisible: true,
  wanderEnabled: true,
  walkSpeed: 60,
  sleepAfterMinutes: 5,
  bubble: { ...DEFAULT_BUBBLE },
  chatIntervalMinutes: 10,
  soundVolume: 0.7,
  pomodoro: { ...DEFAULT_POMODORO },
  doNotDisturbUntil: null,
  lastMorningGreeting: null,
  autoHideFullscreen: true,
  walkOnWindows: true,
  autoClimb: true,
  running: false,
  autoFly: true,
  autoFlip: true,
  crossDisplays: true,
  wrapDisplays: true
}

const unit = z.number().min(0).max(1)
const clampNumber = (min: number, max: number, fallback: number) =>
  z
    .number()
    .refine(Number.isFinite)
    .catch(fallback)
    .transform((v) => Math.min(max, Math.max(min, v)))
const intInRange = (min: number, max: number, fallback: number) =>
  clampNumber(min, max, fallback).transform(Math.round)
const hexColor = (fallback: string) =>
  z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .catch(fallback)

const PointSchema = z.object({ x: z.number(), y: z.number() })

/** Một nhóm lời thoại: bỏ dòng trống, cắt dòng quá dài, giới hạn số dòng. */
const lines = (fallback: string[]) =>
  z
    .array(z.unknown())
    .catch(fallback)
    .transform((items) =>
      items
        .filter((s): s is string => typeof s === 'string')
        .map((s) => s.trim().slice(0, DIALOGUE_MAX_LENGTH))
        .filter((s) => s.length > 0)
        .slice(0, DIALOGUE_MAX_LINES)
    )

const DialogueSchema = z
  .object({
    idle: lines(DEFAULT_DIALOGUE.idle),
    click: lines(DEFAULT_DIALOGUE.click),
    drag: lines(DEFAULT_DIALOGUE.drag),
    morning: lines(DEFAULT_DIALOGUE.morning)
  })
  .catch(structuredClone(DEFAULT_DIALOGUE))

const SheetSchema = z
  .object({
    columns: z.number().int().min(1).max(64),
    rows: z.number().int().min(1).max(64),
    frameCount: z.number().int().min(1),
    fps: z.number().min(1).max(60)
  })
  .transform((s) => ({ ...s, frameCount: Math.min(s.frameCount, s.columns * s.rows) }))
  .nullable()
  .catch(null)

const CharacterSchema = z.object({
  id: z.string().min(1),
  name: z.string().catch('Nhân vật'),
  imageFile: z.string().min(1),
  originalImageFile: z.string().min(1).nullable().catch(null),
  naturalWidth: z.number().int().positive(),
  naturalHeight: z.number().int().positive(),
  scale: z.number().catch(1).transform(clampScale),
  flipped: z.boolean().catch(false),
  anchor: z.object({ x: unit, y: unit }).catch({ ...DEFAULT_ANCHOR }),
  position: PointSchema.nullable().catch(null),
  createdAt: z.number().catch(0),
  dialogue: DialogueSchema,
  sheet: SheetSchema
})

const BubbleSchema = z
  .object({
    fontFamily: z.string().min(1).max(64).catch(DEFAULT_BUBBLE.fontFamily),
    fontSize: intInRange(BUBBLE_FONT_SIZE_MIN, BUBBLE_FONT_SIZE_MAX, DEFAULT_BUBBLE.fontSize),
    textColor: hexColor(DEFAULT_BUBBLE.textColor),
    backgroundColor: hexColor(DEFAULT_BUBBLE.backgroundColor),
    durationSeconds: clampNumber(BUBBLE_DURATION_MIN, BUBBLE_DURATION_MAX, DEFAULT_BUBBLE.durationSeconds),
    typingSpeed: intInRange(0, TYPING_SPEED_MAX, DEFAULT_BUBBLE.typingSpeed)
  })
  .catch({ ...DEFAULT_BUBBLE })

const PomodoroConfigSchema = z
  .object({
    workMinutes: intInRange(1, 180, DEFAULT_POMODORO.workMinutes),
    shortBreakMinutes: intInRange(1, 60, DEFAULT_POMODORO.shortBreakMinutes),
    longBreakMinutes: intInRange(1, 120, DEFAULT_POMODORO.longBreakMinutes),
    cyclesBeforeLongBreak: intInRange(1, 12, DEFAULT_POMODORO.cyclesBeforeLongBreak)
  })
  .catch({ ...DEFAULT_POMODORO })

const SettingsSchema = z
  .object({
    themeMode: z.enum(THEME_MODES).catch(DEFAULT_SETTINGS.themeMode),
    themeAccent: z.enum(THEME_ACCENTS).catch(DEFAULT_SETTINGS.themeAccent),
    autoStart: z.boolean().catch(DEFAULT_SETTINGS.autoStart),
    petVisible: z.boolean().catch(DEFAULT_SETTINGS.petVisible),
    wanderEnabled: z.boolean().catch(DEFAULT_SETTINGS.wanderEnabled),
    walkSpeed: intInRange(WALK_SPEED_MIN, WALK_SPEED_MAX, DEFAULT_SETTINGS.walkSpeed),
    sleepAfterMinutes: z.number().int().min(0).max(24 * 60).catch(DEFAULT_SETTINGS.sleepAfterMinutes),
    bubble: BubbleSchema,
    chatIntervalMinutes: z.number().int().min(0).max(24 * 60).catch(DEFAULT_SETTINGS.chatIntervalMinutes),
    soundVolume: clampNumber(0, 1, DEFAULT_SETTINGS.soundVolume),
    pomodoro: PomodoroConfigSchema,
    doNotDisturbUntil: z.number().nullable().catch(null),
    lastMorningGreeting: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable()
      .catch(null),
    autoHideFullscreen: z.boolean().catch(DEFAULT_SETTINGS.autoHideFullscreen),
    walkOnWindows: z.boolean().catch(DEFAULT_SETTINGS.walkOnWindows),
    autoClimb: z.boolean().catch(DEFAULT_SETTINGS.autoClimb),
    running: z.boolean().catch(DEFAULT_SETTINGS.running),
    autoFly: z.boolean().catch(DEFAULT_SETTINGS.autoFly),
    autoFlip: z.boolean().catch(DEFAULT_SETTINGS.autoFlip),
    crossDisplays: z.boolean().catch(DEFAULT_SETTINGS.crossDisplays),
    wrapDisplays: z.boolean().catch(DEFAULT_SETTINGS.wrapDisplays)
  })
  .catch(structuredClone(DEFAULT_SETTINGS))

const ReminderSchema = z.object({
  id: z.string().min(1),
  text: z.string().trim().min(1).max(300),
  enabled: z.boolean().catch(true),
  repeat: z.enum(['once', 'daily', 'weekly', 'hourly', 'interval']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).catch(''),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  weekdays: z
    .array(z.number().int().min(0).max(6))
    .catch([])
    .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
  intervalMinutes: intInRange(REMINDER_INTERVAL_MIN, REMINDER_INTERVAL_MAX, 30),
  sound: z.boolean().catch(true),
  notify: z.boolean().catch(true),
  createdAt: z.number().catch(0),
  lastFiredAt: z.number().nullable().catch(null),
  snoozedUntil: z.number().nullable().catch(null)
})

const PomodoroStateSchema = z.object({
  phase: z.enum(['work', 'shortBreak', 'longBreak']),
  startedAt: z.number(),
  endsAt: z.number(),
  completedWork: z.number().int().min(0).catch(0)
})

export function createDefaultConfig(): AppConfig {
  return {
    version: CONFIG_VERSION,
    shownCharacterIds: [],
    characters: [],
    settings: structuredClone(DEFAULT_SETTINGS),
    reminders: [],
    pomodoro: null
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

/** Kiểm tra một lời nhắc. Trả về null nếu hỏng (vd. lặp theo tuần mà không chọn ngày nào). */
export function parseReminder(raw: unknown): Reminder | null {
  const result = ReminderSchema.safeParse(raw)
  if (!result.success) return null
  const r = result.data
  if ((r.repeat === 'once' || r.repeat === 'interval') && !r.date) return null
  if (r.repeat === 'weekly' && r.weekdays.length === 0) return null
  return r
}

export function parsePomodoroState(raw: unknown): PomodoroState | null {
  const result = PomodoroStateSchema.safeParse(raw)
  return result.success ? result.data : null
}

/**
 * Chuẩn hoá dữ liệu đã migrate về đúng AppConfig.
 * Đầu vào phải ở version hiện tại (gọi migrate() trước).
 */
export function normalizeConfig(raw: unknown): AppConfig {
  const obj = isRecord(raw) ? raw : {}

  const characters = uniqueById(arrayOf(obj.characters).map(parseCharacter))
  const reminders = uniqueById(arrayOf(obj.reminders).map(parseReminder))

  const knownIds = new Set(characters.map((c) => c.id))
  const shownCharacterIds = [
    ...new Set(arrayOf(obj.shownCharacterIds).filter((id): id is string => typeof id === 'string' && knownIds.has(id)))
  ].slice(0, MAX_SHOWN_CHARACTERS)

  return {
    version: CONFIG_VERSION,
    shownCharacterIds,
    characters,
    settings: parseSettings(obj.settings),
    reminders,
    pomodoro: parsePomodoroState(obj.pomodoro)
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function arrayOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function uniqueById<T extends { id: string }>(items: (T | null)[]): T[] {
  const seen = new Set<string>()
  const out: T[] = []
  for (const item of items) {
    if (item && !seen.has(item.id)) {
      seen.add(item.id)
      out.push(item)
    }
  }
  return out
}
