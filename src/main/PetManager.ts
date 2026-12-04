// PetManager: tạo/xoá cửa sổ cho từng nhân vật theo cấu hình, chuyển lời thoại tới nhân vật.
// Hiện tại chỉ nhân vật "active" được hiển thị, nhưng cấu trúc Map<id, PetWindow>
// sẵn sàng cho nhiều nhân vật chạy cùng lúc (Phase 4).
import type { PetInput } from '../shared/ipc'
import { localDateKey } from '../shared/schedule'
import { isMorning } from '../shared/speech'
import type { AppConfig, AppSettings, BubbleCloseReason, Point } from '../shared/types'
import type { Surface, Trick } from './behavior/PetBehavior'
import { PetWindow, type PetWindowHooks, type SayOptions } from './PetWindow'
import type { Size } from './petLayout'
import type { ScreenService } from './ScreenService'

export interface PetManagerHooks {
  showContextMenu(pet: PetWindow): void
  /** Lưu vị trí bền vững (ghi file). Được gọi ngoài vòng sync để tránh lặp vô hạn. */
  savePosition(characterId: string, foot: Point): void
  /** Đã chào buổi sáng hôm nay (YYYY-MM-DD): lưu lại để không chào lần nữa. */
  markGreeted(dateKey: string): void
}

/** Không làm phiền đang bật? */
export function isDoNotDisturb(settings: AppSettings, now: number): boolean {
  return settings.doNotDisturbUntil !== null && settings.doNotDisturbUntil > now
}

export class PetManager {
  private readonly pets = new Map<string, PetWindow>()
  /** Vị trí gần nhất của từng nhân vật trong phiên (kể cả khi đang bị ẩn). */
  private readonly lastFoot = new Map<string, Point>()
  private userIdle = false
  /** Thứ tự nhân vật đang hiện (nhân vật đầu là nhân vật chính). */
  private order: string[] = []
  private fullscreenDisplays = new Set<number>()
  private ledges: Surface[] = []
  private settings: AppSettings | null = null
  private readonly windowHooks: PetWindowHooks

  constructor(
    private readonly screens: ScreenService,
    private readonly hooks: PetManagerHooks
  ) {
    screens.onChange(() => {
      for (const pet of this.pets.values()) pet.relayout()
    })
    this.windowHooks = {
      onContextMenu: (pet) => this.hooks.showContextMenu(pet),
      onRest: (pet) => {
        const foot = pet.foot
        this.lastFoot.set(pet.characterId, foot)
        // Hoãn ghi: tránh ghi cấu hình ngay trong lúc đang xử lý sự kiện của cửa sổ.
        setImmediate(() => this.hooks.savePosition(pet.characterId, foot))
      }
    }
  }

  /** Đồng bộ danh sách cửa sổ với cấu hình. Gọi mỗi khi cấu hình đổi (và khi hết giờ Không làm phiền). */
  sync(config: AppConfig): void {
    this.settings = config.settings
    const visible = config.settings.petVisible && !isDoNotDisturb(config.settings, Date.now())
    const shown = visible
      ? config.shownCharacterIds
          .map((id) => config.characters.find((c) => c.id === id))
          .filter((c): c is NonNullable<typeof c> => c !== undefined)
      : []
    this.order = shown.map((c) => c.id)
    const wanted = new Map(shown.map((c) => [c.id, c]))

    for (const [id, pet] of this.pets) {
      if (!wanted.has(id)) {
        this.lastFoot.set(id, pet.foot)
        pet.destroy()
        this.pets.delete(id)
      }
    }

    let created = false
    for (const [id, profile] of wanted) {
      const existing = this.pets.get(id)
      if (existing) {
        existing.update(profile)
        existing.applySettings(config.settings)
        continue
      }
      const slot = this.order.indexOf(id)
      const pet = new PetWindow(profile, this.screens, config.settings, this.windowHooks, this.lastFoot.get(id), slot)
      if (this.userIdle) pet.setUserIdle(true)
      if (this.ledges.length > 0) pet.setLedges(this.ledges)
      if (config.settings.autoHideFullscreen && this.fullscreenDisplays.has(pet.displayId)) pet.setSuppressed(true)
      pet.win.on('closed', () => {
        if (this.pets.get(id) === pet) this.pets.delete(id)
      })
      this.pets.set(id, pet)
      created = true
    }
    if (created) this.greetIfMorning()
    if (!config.settings.autoHideFullscreen) this.applyFullscreen(new Set())
  }

  /**
   * Các màn hình đang có ứng dụng toàn màn hình. Nhân vật trên các màn hình đó bị ẩn tạm
   * (nếu bật tự ẩn), nhân vật ở màn hình khác vẫn hiện bình thường.
   */
  setFullscreenDisplays(displayIds: ReadonlySet<number>): void {
    this.fullscreenDisplays = new Set(displayIds)
    if (this.settings?.autoHideFullscreen === false) return
    this.applyFullscreen(this.fullscreenDisplays)
  }

  private applyFullscreen(displayIds: ReadonlySet<number>): void {
    for (const pet of this.pets.values()) {
      // Đang ẩn thì giữ theo màn hình lúc ẩn (nhân vật không di chuyển khi bị ẩn).
      pet.setSuppressed(displayIds.has(pet.displayId))
    }
  }

  /** Nhân vật chính đang nhìn thấy được: nhân vật đầu tiên trong danh sách, bỏ qua nhân vật đang bị ẩn tạm. */
  private primaryPet(): PetWindow | undefined {
    for (const id of this.order) {
      const pet = this.pets.get(id)
      if (pet && !pet.suppressed) return pet
    }
    return undefined
  }

  /** Gờ mép trên cửa sổ khác cho mọi nhân vật đứng. */
  setLedges(ledges: Surface[]): void {
    this.ledges = ledges
    for (const pet of this.pets.values()) pet.setLedges(ledges)
  }

  /** Nhân vật chính đang nhìn thấy (để Settings giải thích tính năng đứng trên cửa sổ). */
  primaryLedgeInfo(): { usable: number; neededHeadroom: number } | null {
    return this.primaryPet()?.ledgeInfo() ?? null
  }

  anyPetOnLedge(): boolean {
    for (const pet of this.pets.values()) if (pet.standingOnLedge) return true
    return false
  }

  hasVisiblePet(): boolean {
    return this.primaryPet() !== undefined
  }

  findByWebContentsId(webContentsId: number): PetWindow | undefined {
    for (const pet of this.pets.values()) {
      if (!pet.win.isDestroyed() && pet.webContentsId === webContentsId) return pet
    }
    return undefined
  }

  handleInput(webContentsId: number, input: PetInput): void {
    this.findByWebContentsId(webContentsId)?.handleInput(input)
  }

  bubbleReady(webContentsId: number, id: number, size: Size): void {
    this.findByWebContentsId(webContentsId)?.onBubbleReady(id, size)
  }

  bubbleClosed(webContentsId: number, id: number, reason: BubbleCloseReason): void {
    this.findByWebContentsId(webContentsId)?.onBubbleClosed(id, reason)
  }

  trick(characterId: string, trick: Trick): void {
    this.pets.get(characterId)?.trick(trick)
  }

  previewScale(characterId: string, scale: number): void {
    this.pets.get(characterId)?.setPreviewScale(scale)
  }

  /** Nhân vật chính nói một câu. Trả về false nếu không có ai để nói. */
  say(text: string, options?: SayOptions): boolean {
    return this.primaryPet()?.say(text, options) ?? false
  }

  speakGroup(group: Parameters<PetWindow['speakGroup']>[0]): boolean {
    return this.primaryPet()?.speakGroup(group) ?? false
  }

  setUserIdle(idle: boolean): void {
    this.userIdle = idle
    for (const pet of this.pets.values()) pet.setUserIdle(idle)
    if (!idle) this.greetIfMorning()
  }

  /** Chào buổi sáng một lần mỗi ngày: lúc nhân vật xuất hiện hoặc khi người dùng quay lại máy. */
  greetIfMorning(now = new Date()): void {
    if (!this.settings || this.userIdle || !isMorning(now)) return
    const today = localDateKey(now)
    if (this.settings.lastMorningGreeting === today) return
    if (this.speakGroup('morning')) {
      this.settings = { ...this.settings, lastMorningGreeting: today }
      setImmediate(() => this.hooks.markGreeted(today))
    }
  }

  /** Vị trí hiện tại của mọi nhân vật đã từng hiện trong phiên (để lưu khi thoát). */
  currentPositions(): Map<string, Point> {
    const result = new Map(this.lastFoot)
    for (const [id, pet] of this.pets) result.set(id, pet.foot)
    return result
  }

  destroyAll(): void {
    for (const [id, pet] of this.pets) {
      this.lastFoot.set(id, pet.foot)
      pet.destroy()
    }
    this.pets.clear()
  }
}
