// Kiểu dữ liệu dùng chung: hồ sơ nhân vật, cài đặt, cấu hình.
import type { THEME_ACCENTS, THEME_MODES } from './constants'

export interface Point {
  x: number
  y: number
}

/** Điểm neo chuẩn hoá 0..1 trên ảnh gốc (mặc định: giữa cạnh dưới = chân nhân vật). */
export type Anchor = Point

/** Các nhóm lời thoại của một nhân vật. */
export type DialogueGroup = 'idle' | 'click' | 'drag' | 'morning'

export type Dialogue = Record<DialogueGroup, string[]>

/** Sprite sheet: nhiều khung hình xếp theo lưới trong một ảnh, chạy lần lượt từ trái sang phải, trên xuống dưới. */
export interface SpriteSheet {
  columns: number
  rows: number
  /** Số khung hình dùng (có thể ít hơn columns × rows nếu hàng cuối không đầy). */
  frameCount: number
  /** Khung hình/giây. */
  fps: number
}

export interface CharacterProfile {
  id: string
  name: string
  /** Tên file ảnh nằm trong userData/characters/<id>/ */
  imageFile: string
  /** Ảnh gốc lúc import, giữ lại khi ảnh đang dùng là bản đã bỏ nền (để khôi phục). null = đang dùng ảnh gốc. */
  originalImageFile: string | null
  naturalWidth: number
  naturalHeight: number
  /** Tỉ lệ hiển thị, 0.1–3. */
  scale: number
  /** Lật ngang ảnh. */
  flipped: boolean
  anchor: Anchor
  /** Vị trí điểm neo trên màn hình (DIP). null = vị trí mặc định. */
  position: Point | null
  createdAt: number
  dialogue: Dialogue
  /** null = ảnh tĩnh hoặc GIF (GIF tự chạy hoạt ảnh). */
  sheet: SpriteSheet | null
}

/** Kiểu chữ và màu của bong bóng thoại. */
export interface BubbleStyle {
  fontFamily: string
  /** Cỡ chữ, px. */
  fontSize: number
  textColor: string
  backgroundColor: string
  /** Thời gian bong bóng còn hiện sau khi gõ xong, giây. */
  durationSeconds: number
  /** Tốc độ gõ chữ, ký tự/giây. 0 = hiện ngay toàn bộ. */
  typingSpeed: number
}

export interface PomodoroConfig {
  workMinutes: number
  shortBreakMinutes: number
  longBreakMinutes: number
  /** Sau bao nhiêu phiên làm việc thì nghỉ dài. */
  cyclesBeforeLongBreak: number
}

export type PomodoroPhase = 'work' | 'shortBreak' | 'longBreak'

export interface PomodoroState {
  phase: PomodoroPhase
  startedAt: number
  endsAt: number
  /** Số phiên làm việc đã hoàn thành trong chuỗi hiện tại. */
  completedWork: number
}

/** hourly: mỗi giờ vào phút của `time`; interval: mỗi `intervalMinutes` phút kể từ `date` + `time`. */
export type ReminderRepeat = 'once' | 'daily' | 'weekly' | 'hourly' | 'interval'

export interface Reminder {
  id: string
  /** Nội dung nhân vật sẽ nói. */
  text: string
  enabled: boolean
  repeat: ReminderRepeat
  /** Ngày (YYYY-MM-DD, giờ địa phương): ngày nhắc của `once`, ngày bắt đầu của `interval`. */
  date: string
  /** Giờ (HH:mm, giờ địa phương). */
  time: string
  /** Thứ trong tuần cho `weekly`: 0 = Chủ nhật … 6 = Thứ bảy. */
  weekdays: number[]
  /** Khoảng lặp (phút) cho `interval`, 1–1440. */
  intervalMinutes: number
  /** Phát âm thanh khi nhắc. */
  sound: boolean
  /** Hiện thông báo Windows khi nhắc. */
  notify: boolean
  createdAt: number
  /** Lần nhắc gần nhất (epoch ms). */
  lastFiredAt: number | null
  /** Đang hoãn tới thời điểm này (epoch ms). */
  snoozedUntil: number | null
}

/** Các trường của lời nhắc mà Settings được phép sửa. */
export type ReminderInput = Pick<
  Reminder,
  'text' | 'enabled' | 'repeat' | 'date' | 'time' | 'weekdays' | 'intervalMinutes' | 'sound' | 'notify'
>

export type ThemeMode = (typeof THEME_MODES)[number]
export type ThemeAccent = (typeof THEME_ACCENTS)[number]

export interface AppSettings {
  /** Giao diện cửa sổ Cài đặt: sáng, tối hoặc theo Windows. */
  themeMode: ThemeMode
  /** Màu chủ đạo của giao diện (preset pastel). */
  themeAccent: ThemeAccent
  autoStart: boolean
  petVisible: boolean
  /** Cho phép nhân vật tự đi lang thang. */
  wanderEnabled: boolean
  /** Tốc độ đi, DIP/giây. */
  walkSpeed: number
  /** Ngủ sau khi người dùng rảnh bao nhiêu phút. 0 = không bao giờ ngủ. */
  sleepAfterMinutes: number
  bubble: BubbleStyle
  /** Tự nói một câu ngẫu nhiên mỗi bao nhiêu phút. 0 = tắt. */
  chatIntervalMinutes: number
  /** Âm lượng âm thanh nhắc việc, 0–1. */
  soundVolume: number
  pomodoro: PomodoroConfig
  /** Không làm phiền tới thời điểm này (epoch ms). null = tắt. */
  doNotDisturbUntil: number | null
  /** Ngày đã chào buổi sáng gần nhất (YYYY-MM-DD). */
  lastMorningGreeting: string | null
  /** Tự ẩn nhân vật trên màn hình đang có ứng dụng toàn màn hình (game, video). */
  autoHideFullscreen: boolean
  /** Cho nhân vật đứng/đi trên mép trên của cửa sổ khác. */
  walkOnWindows: boolean
  /** Nhân vật tự nhảy lên cửa sổ gần đó (cần walkOnWindows). */
  autoClimb: boolean
  /** Chạy liên tục thay vì đi dạo rồi đứng nghỉ. */
  running: boolean
  /** Nhân vật thỉnh thoảng tự bay lên rồi hạ xuống. */
  autoFly: boolean
  /** Nhân vật thỉnh thoảng tự nhảy lên lộn một vòng. */
  autoFlip: boolean
  /** Nhân vật tự đi (hoặc nhảy) sang màn hình kề bên khi có nhiều màn hình. */
  crossDisplays: boolean
  /** Đi tới tận cùng bên phải/trái của cả dãy màn hình thì xuất hiện ở tận cùng phía bên kia (tắt crossDisplays thì chỉ trong màn hình đang đứng). */
  wrapDisplays: boolean
}

/** Bản vá cài đặt: các object lồng nhau (bubble, pomodoro) được gộp từng trường. */
export type SettingsPatch = Partial<Omit<AppSettings, 'bubble' | 'pomodoro'>> & {
  bubble?: Partial<BubbleStyle>
  pomodoro?: Partial<PomodoroConfig>
}

export interface AppConfig {
  version: number
  /** Các nhân vật đang hiện trên màn hình, theo thứ tự. Nhân vật đầu tiên là nhân vật "chính" (nhắc việc, chào buổi sáng). */
  shownCharacterIds: string[]
  characters: CharacterProfile[]
  settings: AppSettings
  reminders: Reminder[]
  /** Phiên pomodoro đang chạy, lưu lại để tiếp tục sau khi khởi động lại. */
  pomodoro: PomodoroState | null
}

/** Các trường của nhân vật mà Settings được phép sửa. */
export type CharacterPatch = Partial<Pick<CharacterProfile, 'name' | 'scale' | 'flipped' | 'anchor' | 'sheet'>> & {
  /** Chỉ các nhóm được gửi mới bị thay. */
  dialogue?: Partial<Dialogue>
}

/** Gỡ cài đặt: những dữ liệu người dùng muốn xoá (mặc định không xoá gì). */
export interface UninstallChoices {
  /** Ảnh nhân vật đã import (và lời thoại, cỡ, điểm neo của chúng). */
  characters: boolean
  reminders: boolean
  /** Cài đặt chung, giao diện, pomodoro: đưa về mặc định. */
  settings: boolean
  /** Bộ nhớ đệm của trình duyệt bên trong app (cache, localStorage). */
  cache: boolean
}

/** Trạng thái hành vi mà renderer dùng để chọn hiệu ứng. */
/** Tình trạng tính năng đứng trên cửa sổ khác, để Settings giải thích vì sao đứng được hay không. */
export interface LedgeStatus {
  enabled: boolean
  /** Số cửa sổ ứng dụng đang hiện trên màn hình (đã lọc cửa sổ ẩn/desktop ảo khác). */
  windowCount: number
  /** Số gờ nhân vật chính đứng được trên màn hình của nó. */
  usableCount: number
  /** Số cửa sổ đang phóng to (mép trên sát đỉnh màn hình nên không có chỗ đứng). */
  maximizedCount: number
  /** Cần ít nhất bấy nhiêu DIP trống phía trên mép cửa sổ cho nhân vật chính. null = không có nhân vật. */
  neededHeadroom: number | null
}

export type PetVisualState = 'idle' | 'walk' | 'run' | 'talk' | 'drag' | 'fall' | 'sleep' | 'jump' | 'fly' | 'flip'

/** Dữ liệu cửa sổ pet cần để vẽ. */
export interface PetViewModel {
  characterId: string
  imageUrl: string
  /** Lật ngang ảnh khi hiển thị (đã tính cả hướng đi). */
  flipped: boolean
  state: PetVisualState
  bubbleStyle: BubbleStyle
  soundVolume: number
  sheet: SpriteSheet | null
}

/** Nút bấm trong bong bóng (dùng cho nhắc việc). */
export type BubbleAction = 'done' | 'snooze'

/** Một câu nhân vật cần nói. */
export interface SpeechRequest {
  id: number
  text: string
  kind: 'chat' | 'reminder'
  /** Nút bấm hiển thị trong bong bóng. */
  actions: BubbleAction[]
  /** Phát âm thanh khi bắt đầu nói. */
  sound: boolean
  /** true = giữ bong bóng tới khi người dùng bấm (nhắc việc). */
  sticky: boolean
}

/** Bố cục cửa sổ nhân vật khi có/không có bong bóng (đơn vị DIP = CSS px). */
export interface PetLayout {
  spriteWidth: number
  spriteHeight: number
  bubble: {
    id: number
    placement: 'above' | 'below'
    /** Lệch mép trái bong bóng so với tâm ngang của ảnh. */
    offsetX: number
    /** Vị trí mũi nhọn, tính từ mép trái bong bóng. */
    tailX: number
  } | null
}

export type BubbleCloseReason = 'timeout' | 'dismiss' | BubbleAction
