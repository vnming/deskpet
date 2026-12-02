// PetWindow: một cửa sổ trong suốt cho một nhân vật + vòng lặp hành vi của nhân vật đó.
// Cửa sổ chỉ vừa khít ảnh (Phase 3 sẽ nới thêm chỗ cho bong bóng thoại),
// KHÔNG dùng overlay toàn màn hình.
//
// Vòng lặp tự điều chỉnh nhịp: chỉ chạy theo frame khi nhân vật đang đi/rơi/bị kéo;
// khi đứng yên thì chỉ hẹn giờ tới lần quyết định kế tiếp; khi ngủ thì không có timer nào.
import { BrowserWindow } from 'electron'
import { characterAssetUrl } from '../shared/constants'
import { IPC, type EventMap, type PetEffect, type PetInput } from '../shared/ipc'
import type { AppSettings, CharacterProfile, PetViewModel, Point } from '../shared/types'
import { PetBehavior, type BehaviorEffect, type World } from './behavior/PetBehavior'
import { boundsForFoot, defaultFoot, worldFor, type Rect } from './petLayout'
import { loadRendererPage, preloadPath } from './paths'
import type { ScreenService } from './ScreenService'

/** Nhịp cập nhật khi rơi/kéo (mượt) và khi đi bộ (chậm, tiết kiệm CPU). */
const FRAME_MS = 1000 / 60
const WALK_FRAME_MS = 1000 / 30

export interface PetWindowHooks {
  /** Người dùng click phải vào nhân vật. */
  onContextMenu(pet: PetWindow): void
  /** Nhân vật vừa tiếp đất sau khi rơi: thời điểm tốt để lưu vị trí. */
  onRest(pet: PetWindow): void
}

export class PetWindow {
  readonly win: BrowserWindow
  private profile: CharacterProfile
  private readonly behavior: PetBehavior
  /** Tỉ lệ tạm thời khi người dùng đang kéo thanh trượt (chưa lưu). */
  private previewScale: number | null = null
  private lastBounds: Rect | null = null
  private lastViewKey = ''
  private timer: NodeJS.Timeout | null = null
  /** Khoảng cách từ con trỏ tới điểm chân khi bắt đầu kéo. */
  private dragOffset: Point | null = null
  private destroyed = false

  constructor(
    profile: CharacterProfile,
    private readonly screens: ScreenService,
    settings: AppSettings,
    private readonly hooks: PetWindowHooks,
    rememberedFoot?: Point
  ) {
    this.profile = profile
    this.behavior = new PetBehavior(
      { foot: this.initialFoot(profile, rememberedFoot) },
      { wanderEnabled: settings.wanderEnabled, walkSpeed: settings.walkSpeed },
      performance.now()
    )

    const bounds = this.computeBounds()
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
    this.win.on('closed', () => this.stopLoop())
    void loadRendererPage(this.win, 'pet')
    this.kick()
  }

  get characterId(): string {
    return this.profile.id
  }

  get webContentsId(): number {
    return this.win.webContents.id
  }

  get foot(): Point {
    return this.behavior.foot
  }

  getView(): PetViewModel {
    return {
      characterId: this.profile.id,
      imageUrl: characterAssetUrl(this.profile.id, this.profile.imageFile),
      flipped: this.displayFlipped(),
      state: this.behavior.state
    }
  }

  /** Cập nhật hồ sơ (kích thước, lật ảnh...) mà vẫn giữ chân nhân vật đứng yên. */
  update(profile: CharacterProfile): void {
    this.profile = profile
    this.previewScale = null
    this.win.setTitle(profile.name)
    this.refreshWindow()
    this.kick()
  }

  applySettings(settings: AppSettings): void {
    this.apply(
      this.behavior.send(
        { type: 'configure', config: { wanderEnabled: settings.wanderEnabled, walkSpeed: settings.walkSpeed } },
        performance.now()
      )
    )
    this.kick()
  }

  setPreviewScale(scale: number): void {
    this.previewScale = scale
    this.refreshWindow()
    this.kick()
  }

  /** Giữ nhân vật đứng yên (true) hoặc cho đi tiếp (false). */
  hold(held: boolean): void {
    this.apply(this.behavior.send({ type: 'hold', held }, performance.now()))
    this.kick()
  }

  setUserIdle(idle: boolean): void {
    this.apply(this.behavior.send({ type: idle ? 'userIdle' : 'userActive' }, performance.now()))
    this.kick()
  }

  handleInput(input: PetInput): void {
    const now = performance.now()
    switch (input.type) {
      case 'dragStart': {
        const cursor = this.screens.getCursorPoint()
        const foot = this.behavior.foot
        this.dragOffset = { x: cursor.x - foot.x, y: cursor.y - foot.y }
        this.apply(this.behavior.send({ type: 'dragStart' }, now))
        break
      }
      case 'dragEnd':
        this.dragOffset = null
        this.apply(this.behavior.send({ type: 'dragEnd' }, now))
        break
      case 'click':
        this.apply(this.behavior.send({ type: 'click' }, now))
        break
      case 'contextMenu':
        this.hooks.onContextMenu(this)
        return
    }
    this.kick()
  }

  setIgnoreMouse(ignore: boolean): void {
    if (this.win.isDestroyed()) return
    if (ignore) this.win.setIgnoreMouseEvents(true, { forward: true })
    else this.win.setIgnoreMouseEvents(false)
  }

  /** Gọi khi màn hình thay đổi: tick ngay để nhân vật rơi/được đặt lại vào vùng hợp lệ. */
  relayout(): void {
    this.kick()
  }

  destroy(): void {
    this.stopLoop()
    if (!this.win.isDestroyed()) this.win.destroy()
  }

  // ---------- vòng lặp ----------

  /** Tick ngay lập tức rồi tự hẹn lần sau. */
  private kick(): void {
    if (this.destroyed) return
    this.clearTimer()
    this.step()
  }

  private readonly step = (): void => {
    this.timer = null
    if (this.destroyed || this.win.isDestroyed()) return
    const now = performance.now()

    if (this.behavior.state === 'drag' && this.dragOffset) {
      const cursor = this.screens.getCursorPoint()
      const foot = { x: cursor.x - this.dragOffset.x, y: cursor.y - this.dragOffset.y }
      this.apply(this.behavior.send({ type: 'dragMove', foot }, now))
    }
    this.apply(this.behavior.tick(now, this.world()))
    this.schedule(now)
  }

  private schedule(now: number): void {
    const delay = this.behavior.nextTickDelay(now)
    if (!Number.isFinite(delay)) return // ngủ: chờ sự kiện
    const frame = this.behavior.state === 'walk' ? WALK_FRAME_MS : FRAME_MS
    this.timer = setTimeout(this.step, delay === 0 ? frame : Math.max(frame, delay))
  }

  private apply(effects: BehaviorEffect[]): void {
    let moved = false
    let viewChanged = false
    for (const effect of effects) {
      switch (effect.type) {
        case 'moved':
          moved = true
          break
        case 'facingChanged':
          // Lật ảnh làm điểm neo đổi phía => cần đặt lại bounds.
          moved = true
          viewChanged = true
          break
        case 'stateChanged':
          viewChanged = true
          if (effect.from === 'fall' && effect.to === 'idle') this.hooks.onRest(this)
          break
        case 'landed':
          this.sendEffect({ type: 'landed', speed: effect.speed })
          break
        case 'talkStarted':
          this.sendEffect({ type: 'talk' })
          break
      }
    }
    if (moved) this.applyBounds(this.computeBounds())
    if (viewChanged) this.sendView()
  }

  // ---------- hình học ----------

  /** Lật hiển thị = lựa chọn của người dùng XOR đang đi sang trái. */
  private displayFlipped(): boolean {
    return this.profile.flipped !== (this.behavior.facing === -1)
  }

  private layoutProfile(): CharacterProfile {
    return { ...this.profile, flipped: this.displayFlipped() }
  }

  private scale(): number {
    return this.previewScale ?? this.profile.scale
  }

  private world(): World {
    const area = this.screens.getWorkAreaNear(this.behavior.foot)
    return worldFor(this.layoutProfile(), area, this.scale())
  }

  private computeBounds(): Rect {
    return boundsForFoot(this.layoutProfile(), this.behavior.foot, this.scale())
  }

  private initialFoot(profile: CharacterProfile, remembered?: Point): Point {
    for (const candidate of [remembered, profile.position]) {
      if (candidate && this.screens.isPointVisible(candidate)) return candidate
    }
    return defaultFoot(profile, this.screens.getPrimaryWorkArea())
  }

  private refreshWindow(): void {
    this.applyBounds(this.computeBounds())
    this.sendView()
  }

  private applyBounds(bounds: Rect): void {
    if (this.win?.isDestroyed()) return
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
    // Luôn đặt cả kích thước (không dùng setPosition) để tránh cửa sổ "phình" dần ở DPI lẻ.
    this.win?.setBounds(bounds)
  }

  private sendView(): void {
    const view = this.getView()
    const key = JSON.stringify(view)
    if (key === this.lastViewKey) return
    this.lastViewKey = key
    this.send(IPC.petViewChanged, view)
  }

  private sendEffect(effect: PetEffect): void {
    this.send(IPC.petEffect, effect)
  }

  private send<C extends keyof EventMap>(channel: C, payload: EventMap[C]): void {
    if (this.win && !this.win.isDestroyed()) this.win.webContents.send(channel, payload)
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
  }

  private stopLoop(): void {
    this.destroyed = true
    this.clearTimer()
  }
}
