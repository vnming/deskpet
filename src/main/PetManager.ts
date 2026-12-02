// PetManager: tạo/xoá cửa sổ cho từng nhân vật theo cấu hình.
// Hiện tại chỉ nhân vật "active" được hiển thị, nhưng cấu trúc Map<id, PetWindow>
// sẵn sàng cho nhiều nhân vật chạy cùng lúc (Phase 4).
import type { PetInput } from '../shared/ipc'
import type { AppConfig, Point } from '../shared/types'
import { PetWindow, type PetWindowHooks } from './PetWindow'
import type { ScreenService } from './ScreenService'

export interface PetManagerHooks {
  showContextMenu(pet: PetWindow): void
  /** Lưu vị trí bền vững (ghi file). Được gọi ngoài vòng sync để tránh lặp vô hạn. */
  savePosition(characterId: string, foot: Point): void
}

export class PetManager {
  private readonly pets = new Map<string, PetWindow>()
  /** Vị trí gần nhất của từng nhân vật trong phiên (kể cả khi đang bị ẩn). */
  private readonly lastFoot = new Map<string, Point>()
  private userIdle = false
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

  /** Đồng bộ danh sách cửa sổ với cấu hình. Gọi mỗi khi cấu hình đổi. */
  sync(config: AppConfig): void {
    const wanted = new Map(
      config.characters
        .filter((c) => config.settings.petVisible && c.id === config.activeCharacterId)
        .map((c) => [c.id, c])
    )

    for (const [id, pet] of this.pets) {
      if (!wanted.has(id)) {
        this.lastFoot.set(id, pet.foot)
        pet.destroy()
        this.pets.delete(id)
      }
    }

    for (const [id, profile] of wanted) {
      const existing = this.pets.get(id)
      if (existing) {
        existing.update(profile)
        existing.applySettings(config.settings)
        continue
      }
      const pet = new PetWindow(profile, this.screens, config.settings, this.windowHooks, this.lastFoot.get(id))
      if (this.userIdle) pet.setUserIdle(true)
      pet.win.on('closed', () => {
        if (this.pets.get(id) === pet) this.pets.delete(id)
      })
      this.pets.set(id, pet)
    }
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

  previewScale(characterId: string, scale: number): void {
    this.pets.get(characterId)?.setPreviewScale(scale)
  }

  setUserIdle(idle: boolean): void {
    this.userIdle = idle
    for (const pet of this.pets.values()) pet.setUserIdle(idle)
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
