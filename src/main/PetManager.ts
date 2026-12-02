// PetManager: tạo/xoá cửa sổ cho từng nhân vật theo cấu hình.
// Hiện tại chỉ nhân vật "active" được hiển thị, nhưng cấu trúc Map<id, PetWindow>
// sẵn sàng cho nhiều nhân vật chạy cùng lúc (Phase 4).
import type { AppConfig } from '../shared/types'
import { PetWindow } from './PetWindow'
import type { ScreenService } from './ScreenService'

export class PetManager {
  private readonly pets = new Map<string, PetWindow>()

  constructor(private readonly screens: ScreenService) {
    screens.onChange(() => {
      for (const pet of this.pets.values()) pet.relayout()
    })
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
        pet.destroy()
        this.pets.delete(id)
      }
    }

    for (const [id, profile] of wanted) {
      const existing = this.pets.get(id)
      if (existing) {
        existing.update(profile)
      } else {
        const pet = new PetWindow(profile, this.screens)
        pet.win.on('closed', () => {
          if (this.pets.get(id) === pet) this.pets.delete(id)
        })
        this.pets.set(id, pet)
      }
    }
  }

  findByWebContentsId(webContentsId: number): PetWindow | undefined {
    for (const pet of this.pets.values()) {
      if (!pet.win.isDestroyed() && pet.webContentsId === webContentsId) return pet
    }
    return undefined
  }

  previewScale(characterId: string, scale: number): void {
    this.pets.get(characterId)?.setPreviewScale(scale)
  }

  destroyAll(): void {
    for (const pet of this.pets.values()) pet.destroy()
    this.pets.clear()
  }
}
