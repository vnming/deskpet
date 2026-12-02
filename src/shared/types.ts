// Kiểu dữ liệu dùng chung: hồ sơ nhân vật, cài đặt, cấu hình.

export interface Point {
  x: number
  y: number
}

/** Điểm neo chuẩn hoá 0..1 trên ảnh gốc (mặc định: giữa cạnh dưới = chân nhân vật). */
export type Anchor = Point

export interface CharacterProfile {
  id: string
  name: string
  /** Tên file ảnh nằm trong userData/characters/<id>/ */
  imageFile: string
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
}

export interface AppSettings {
  autoStart: boolean
  petVisible: boolean
  /** Cho phép nhân vật tự đi lang thang. */
  wanderEnabled: boolean
  /** Tốc độ đi, DIP/giây. */
  walkSpeed: number
  /** Ngủ sau khi người dùng rảnh bao nhiêu phút. 0 = không bao giờ ngủ. */
  sleepAfterMinutes: number
}

export interface AppConfig {
  version: number
  activeCharacterId: string | null
  characters: CharacterProfile[]
  settings: AppSettings
}

/** Các trường của nhân vật mà Settings được phép sửa. */
export type CharacterPatch = Partial<Pick<CharacterProfile, 'name' | 'scale' | 'flipped' | 'anchor'>>

/** Trạng thái hành vi mà renderer dùng để chọn hiệu ứng. */
export type PetVisualState = 'idle' | 'walk' | 'talk' | 'drag' | 'fall' | 'sleep'

/** Dữ liệu cửa sổ pet cần để vẽ. */
export interface PetViewModel {
  characterId: string
  imageUrl: string
  /** Lật ngang ảnh khi hiển thị (đã tính cả hướng đi). */
  flipped: boolean
  state: PetVisualState
}
