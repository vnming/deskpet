// PetWindow: một cửa sổ trong suốt cho một nhân vật.
// Cửa sổ chỉ vừa khít ảnh (Phase 3 sẽ nới thêm chỗ cho bong bóng thoại),
// KHÔNG dùng overlay toàn màn hình.
import { BrowserWindow } from 'electron'
import { characterAssetUrl } from '../shared/constants'
import { IPC, type EventMap } from '../shared/ipc'
import type { CharacterProfile, PetViewModel, Point } from '../shared/types'
import { boundsForFoot, clampFoot, defaultFoot, type Rect } from './petLayout'
import { loadRendererPage, preloadPath } from './paths'
import type { ScreenService } from './ScreenService'

export class PetWindow {
  readonly win: BrowserWindow
  private profile: CharacterProfile
  /** Toạ độ điểm neo trên màn hình (DIP). */
  private foot: Point
  /** Tỉ lệ tạm thời khi người dùng đang kéo thanh trượt (chưa lưu). */
  private previewScale: number | null = null
  private lastBounds: Rect | null = null

  constructor(
    profile: CharacterProfile,
    private readonly screens: ScreenService
  ) {
    this.profile = profile
    this.foot = this.initialFoot(profile)

    const bounds = boundsForFoot(profile, this.foot)
    this.win = new BrowserWindow({
      ...bounds,
      show: false,
      transparent: true,
      backgroundColor: '#00000000',
      frame: false,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: false,
      focusable: false,
      alwaysOnTop: true,
      title: profile.name,
      webPreferences: {
        preload: preloadPath('pet'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        // Nhân vật vẫn "sống" khi cửa sổ khác che lên.
        backgroundThrottling: false
      }
    })
    // Level screen-saver để nổi trên cả taskbar và cửa sổ alwaysOnTop thường.
    this.win.setAlwaysOnTop(true, 'screen-saver')
    // Mặc định chuột xuyên qua; renderer bật lại khi chuột nằm trên pixel đặc.
    this.win.setIgnoreMouseEvents(true, { forward: true })
    this.applyBounds(bounds)

    this.win.once('ready-to-show', () => {
      if (!this.win.isDestroyed()) this.win.showInactive()
    })
    void loadRendererPage(this.win, 'pet')
  }

  get characterId(): string {
    return this.profile.id
  }

  get webContentsId(): number {
    return this.win.webContents.id
  }

  getView(): PetViewModel {
    return {
      characterId: this.profile.id,
      imageUrl: characterAssetUrl(this.profile.id, this.profile.imageFile),
      flipped: this.profile.flipped
    }
  }

  /** Cập nhật hồ sơ (kích thước, lật ảnh...) mà vẫn giữ chân nhân vật đứng yên. */
  update(profile: CharacterProfile): void {
    const viewChanged = profile.imageFile !== this.profile.imageFile || profile.flipped !== this.profile.flipped
    this.profile = profile
    this.previewScale = null
    this.relayout()
    if (viewChanged) this.send(IPC.petViewChanged, this.getView())
  }

  setPreviewScale(scale: number): void {
    this.previewScale = scale
    this.relayout()
  }

  setIgnoreMouse(ignore: boolean): void {
    if (this.win.isDestroyed()) return
    if (ignore) this.win.setIgnoreMouseEvents(true, { forward: true })
    else this.win.setIgnoreMouseEvents(false)
  }

  /** Gọi khi màn hình thay đổi: đảm bảo nhân vật vẫn nằm trong vùng nhìn thấy. */
  relayout(): void {
    const scale = this.previewScale ?? this.profile.scale
    const workArea = this.screens.getWorkAreaNear(this.foot)
    this.foot = clampFoot(this.profile, this.foot, workArea, scale)
    this.applyBounds(boundsForFoot(this.profile, this.foot, scale))
  }

  destroy(): void {
    if (!this.win.isDestroyed()) this.win.destroy()
  }

  private initialFoot(profile: CharacterProfile): Point {
    if (profile.position && this.screens.isPointVisible(profile.position)) return profile.position
    return defaultFoot(profile, this.screens.getPrimaryWorkArea())
  }

  private applyBounds(bounds: Rect): void {
    if (this.win.isDestroyed()) return
    const last = this.lastBounds
    if (
      last &&
      last.x === bounds.x &&
      last.y === bounds.y &&
      last.width === bounds.width &&
      last.height === bounds.height
    ) {
      return
    }
    this.lastBounds = bounds
    this.win.setBounds(bounds)
  }

  private send<C extends keyof EventMap>(channel: C, payload: EventMap[C]): void {
    if (!this.win.isDestroyed()) this.win.webContents.send(channel, payload)
  }
}
