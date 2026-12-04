// PetWindow: một cửa sổ trong suốt cho một nhân vật + vòng lặp hành vi + lời thoại của nhân vật đó.
// Cửa sổ vừa khít ảnh; khi nói thì nới ra vừa khít ảnh + bong bóng. KHÔNG dùng overlay toàn màn hình.
//
// Vòng lặp tự điều chỉnh nhịp: chỉ chạy theo frame khi nhân vật đang đi/rơi/bị kéo;
// khi đứng yên thì chỉ hẹn giờ tới lần quyết định kế tiếp; khi ngủ thì không có timer nào.
import { BrowserWindow } from 'electron'
import { characterAssetUrl } from '../shared/constants'
import { IPC, type EventMap, type PetEffect, type PetInput } from '../shared/ipc'
import { pickLine, speechDurationMs } from '../shared/speech'
import type {
  AppSettings,
  BubbleCloseReason,
  CharacterProfile,
  DialogueGroup,
  PetLayout,
  PetViewModel,
  Point,
  SpeechRequest
} from '../shared/types'
import {
  CLIMB_CHANCE,
  FLIP_CHANCE,
  FLY_CHANCE,
  PetBehavior,
  type BehaviorEffect,
  type Surface,
  type Trick,
  type World
} from './behavior/PetBehavior'
import { ledgesForWorld } from './ledges'
import { HEADROOM_CLIP, boundsForFoot, defaultFoot, exitsFor, placeBubble, worldFor, type Rect, type Size } from './petLayout'
import { loadRendererPage, preloadPath } from './paths'
import type { ScreenService } from './ScreenService'

/** Nhịp cập nhật khi rơi/kéo (mượt) và khi đi bộ (chậm, tiết kiệm CPU). */
const FRAME_MS = 1000 / 60
const WALK_FRAME_MS = 1000 / 30
/** Bong bóng nhắc việc tự đóng sau khoảng này nếu không ai bấm (vẫn còn thông báo Windows). */
const STICKY_MAX_MS = 10 * 60_000
/** Các trạng thái ở trên không: chuyển từ đây sang idle nghĩa là vừa đáp xuống. */
const AIRBORNE: ReadonlySet<string> = new Set(['fall', 'jump', 'fly', 'flip'])

/** Cài đặt -> cấu hình máy trạng thái cho các động tác tự làm (đang chạy vẫn bay/lộn, chỉ không leo cửa sổ). */
function trickChances(settings: AppSettings): { flyChance: number; flipChance: number; running: boolean } {
  return {
    flyChance: settings.autoFly ? FLY_CHANCE : 0,
    flipChance: settings.autoFlip ? FLIP_CHANCE : 0,
    running: settings.running
  }
}

let nextSpeechId = 1

/** Lý do giữ nhân vật đứng yên. */
export type HoldReason = 'menu' | 'reminder' | 'suppressed'

export interface PetWindowHooks {
  /** Người dùng click phải vào nhân vật. */
  onContextMenu(pet: PetWindow): void
  /** Nhân vật vừa tiếp đất sau khi rơi: thời điểm tốt để lưu vị trí. */
  onRest(pet: PetWindow): void
}

export interface SayOptions {
  kind?: SpeechRequest['kind']
  actions?: SpeechRequest['actions']
  sound?: boolean
  /** Giữ bong bóng (và giữ nhân vật đứng yên) tới khi người dùng bấm nút. */
  sticky?: boolean
  onClosed?: (reason: BubbleCloseReason) => void
}

interface ActiveSpeech {
  request: SpeechRequest
  /** Kích thước bong bóng renderer đã đo; null = chưa đo xong. */
  size: Size | null
  onClosed?: (reason: BubbleCloseReason) => void
  safetyTimer: NodeJS.Timeout | null
}

export class PetWindow {
  readonly win: BrowserWindow
  private profile: CharacterProfile
  private settings: AppSettings
  private readonly behavior: PetBehavior
  /** Tỉ lệ tạm thời khi người dùng đang kéo thanh trượt (chưa lưu). */
  private previewScale: number | null = null
  private lastBounds: Rect | null = null
  private lastViewKey = ''
  private lastLayoutKey = ''
  private timer: NodeJS.Timeout | null = null
  /** Khoảng cách từ con trỏ tới điểm chân khi bắt đầu kéo. */
  private dragOffset: Point | null = null
  private destroyed = false
  private userIdle = false

  private speech: ActiveSpeech | null = null
  /** Lời nhắc chờ tới lượt (khi đang hiện một lời nhắc khác). */
  private readonly queue: { text: string; options: SayOptions }[] = []
  private readonly lastLines = new Map<DialogueGroup, string>()
  private chatTimer: NodeJS.Timeout | null = null
  private readonly holdReasons = new Set<HoldReason>()
  private isSuppressed = false
  /** Màn hình của lần setBounds trước: đổi màn hình (có thể khác DPI) thì đặt bounds hai lần. */
  private lastDisplayId: number | null = null
  /** Gờ mép trên các cửa sổ khác (rỗng nếu tính năng tắt). */
  private ledges: Surface[] = []

  constructor(
    profile: CharacterProfile,
    private readonly screens: ScreenService,
    settings: AppSettings,
    private readonly hooks: PetWindowHooks,
    rememberedFoot?: Point,
    /** Thứ tự nhân vật, dùng để xếp vị trí mặc định không chồng lên nhau. */
    private readonly slot = 0
  ) {
    this.profile = profile
    this.settings = settings
    this.behavior = new PetBehavior(
      { foot: this.initialFoot(profile, rememberedFoot) },
      {
        wanderEnabled: settings.wanderEnabled,
        walkSpeed: settings.walkSpeed,
        ...trickChances(settings),
        climbChance: settings.autoClimb && !settings.running ? CLIMB_CHANCE : 0
      },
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
    // Mặc định chuột xuyên qua; renderer bật lại khi chuột nằm trên pixel đặc hoặc bong bóng.
    this.win.setIgnoreMouseEvents(true, { forward: true })
    this.applyBounds(bounds)

    this.win.once('ready-to-show', () => {
      if (!this.win.isDestroyed()) this.win.showInactive()
    })
    this.win.on('closed', () => this.stopLoop())
    // Trang vừa tải (lần đầu hoặc reload): gửi lại câu đang nói, vì tin gửi trước lúc này bị mất.
    this.win.webContents.on('did-finish-load', () => {
      this.lastLayoutKey = ''
      if (this.speech) {
        this.speech.size = null
        this.send(IPC.petSay, this.speech.request)
      }
    })
    void loadRendererPage(this.win, 'pet')
    this.kick()
    this.scheduleChatter()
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
      state: this.behavior.state === 'walk' && this.settings.running ? 'run' : this.behavior.state,
      bubbleStyle: this.settings.bubble,
      soundVolume: this.settings.soundVolume,
      sheet: this.profile.sheet
    }
  }

  getLayout(): PetLayout {
    const sprite = this.spriteRect()
    const placement = this.bubblePlacement(sprite)
    return {
      spriteWidth: sprite.width,
      spriteHeight: sprite.height,
      bubble:
        placement && this.speech
          ? {
              id: this.speech.request.id,
              placement: placement.placement,
              offsetX: placement.offsetX,
              tailX: placement.tailX
            }
          : null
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

  /** Làm động tác ngay (menu chuột phải). Bỏ qua nếu đang bị kéo, đang rơi hoặc đang ngủ. */
  trick(trick: Trick): void {
    this.apply(this.behavior.send({ type: 'trick', trick }, performance.now()))
    this.kick()
  }

  applySettings(settings: AppSettings): void {
    const chatChanged = settings.chatIntervalMinutes !== this.settings.chatIntervalMinutes
    this.settings = settings
    this.apply(
      this.behavior.send(
        {
          type: 'configure',
          config: {
            wanderEnabled: settings.wanderEnabled,
            walkSpeed: settings.walkSpeed,
            ...trickChances(settings),
            climbChance: settings.autoClimb && !settings.running ? CLIMB_CHANCE : 0
          }
        },
        performance.now()
      )
    )
    this.sendView()
    if (chatChanged) this.scheduleChatter()
    this.kick()
  }

  setPreviewScale(scale: number): void {
    this.previewScale = scale
    this.refreshWindow()
    this.kick()
  }

  /**
   * Giữ nhân vật đứng yên vì một lý do (menu đang mở, đang nhắc việc, đang bị ẩn...).
   * Nhân vật chỉ đi tiếp khi không còn lý do nào.
   */
  hold(reason: HoldReason, held: boolean): void {
    if (held) this.holdReasons.add(reason)
    else this.holdReasons.delete(reason)
    this.apply(this.behavior.send({ type: 'hold', held: this.holdReasons.size > 0 }, performance.now()))
    this.kick()
  }

  /** Màn hình đang chứa nhân vật. */
  get displayId(): number {
    return this.screens.displayIdAt(this.behavior.foot)
  }

  get suppressed(): boolean {
    return this.isSuppressed
  }

  /** Tạm ẩn (vd. có ứng dụng toàn màn hình) mà không huỷ cửa sổ, giữ nguyên vị trí và trạng thái. */
  setSuppressed(suppressed: boolean): void {
    if (suppressed === this.isSuppressed || this.win.isDestroyed()) return
    this.isSuppressed = suppressed
    // Không dùng hide()/show(): với cửa sổ không nhận focus, sau khi show() lại Windows "nuốt" mất cú nhấn
    // chuột đầu tiên và chế độ chuyển tiếp chuột bị hỏng. Thay vào đó làm trong suốt + cho chuột xuyên hẳn.
    if (suppressed) {
      if (this.speech && !this.speech.request.sticky) this.finishSpeech(this.speech.request.id, 'dismiss', true)
      this.win.setOpacity(0)
      this.win.setIgnoreMouseEvents(true)
    } else {
      this.win.setOpacity(1)
      this.win.setIgnoreMouseEvents(true, { forward: true })
    }
    this.sendEffect({ type: 'resetMouse' })
    this.hold('suppressed', suppressed)
  }

  setUserIdle(idle: boolean): void {
    this.userIdle = idle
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
        this.speakGroup('drag')
        break
      }
      case 'dragEnd': {
        // Thả xuống màn hình đang chứa CON TRỎ (không phải điểm chân): khi kéo sát ranh giới hai màn hình,
        // điểm chân có thể đã lấn sang màn hình bên cạnh dù người dùng thả ở màn hình này.
        const area = this.screens.getWorkAreaNear(this.screens.getCursorPoint())
        const w = worldFor(this.layoutProfile(), area, this.scale())
        const foot = this.behavior.foot
        const inside = {
          x: Math.min(w.maxX, Math.max(w.minX, foot.x)),
          y: Math.min(w.floorY, Math.max(w.minY, foot.y))
        }
        this.apply(this.behavior.send({ type: 'dragMove', foot: inside }, now))
        this.dragOffset = null
        this.apply(this.behavior.send({ type: 'dragEnd' }, now))
        break
      }
      case 'click':
        if (!this.speakGroup('click')) this.apply(this.behavior.send({ type: 'talk' }, now))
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

  // ---------- Lời thoại ----------

  /** Nói một câu ngẫu nhiên trong nhóm. Trả về false nếu nhóm trống hoặc đang bận nhắc việc. */
  speakGroup(group: DialogueGroup): boolean {
    const line = pickLine(this.profile.dialogue[group], this.lastLines.get(group) ?? null)
    if (!line) return false
    this.lastLines.set(group, line)
    return this.say(line)
  }

  /**
   * Hiện bong bóng thoại. Nhắc việc được ưu tiên: câu thường không chen ngang nhắc việc,
   * nhắc việc đến khi đang có nhắc việc khác thì xếp hàng.
   */
  say(text: string, options: SayOptions = {}): boolean {
    if (this.destroyed || this.isSuppressed) return false
    const kind = options.kind ?? 'chat'
    if (this.speech?.request.kind === 'reminder') {
      if (kind !== 'reminder') return false
      this.queue.push({ text, options })
      return true
    }
    if (this.speech) this.finishSpeech(this.speech.request.id, 'dismiss', false)

    const request: SpeechRequest = {
      id: nextSpeechId++,
      text,
      kind,
      actions: options.actions ?? [],
      sound: options.sound ?? false,
      sticky: options.sticky ?? false
    }
    const safetyMs = request.sticky ? STICKY_MAX_MS : speechDurationMs(text, this.settings.bubble) + 5000
    const safetyTimer = setTimeout(() => this.finishSpeech(request.id, 'timeout', true), safetyMs)
    this.speech = { request, size: null, onClosed: options.onClosed, safetyTimer }

    // Đứng lại để nói (trừ khi đang bị kéo/đang rơi).
    const now = performance.now()
    if (request.sticky) this.hold('reminder', true)
    const talkMs = request.sticky ? STICKY_MAX_MS : speechDurationMs(text, this.settings.bubble)
    this.apply(this.behavior.send({ type: 'talk', durationMs: talkMs }, now))
    this.send(IPC.petSay, request)
    this.kick()
    this.scheduleChatter()
    return true
  }

  /** Renderer đã đo xong bong bóng: nới cửa sổ cho vừa. */
  onBubbleReady(id: number, size: Size): void {
    if (!this.speech || this.speech.request.id !== id) return
    this.speech.size = { width: Math.ceil(size.width), height: Math.ceil(size.height) }
    this.refreshWindow()
  }

  /** Renderer báo bong bóng đã đóng (hết giờ, bấm nút, click vào bong bóng). */
  onBubbleClosed(id: number, reason: BubbleCloseReason): void {
    this.finishSpeech(id, reason, false)
  }

  destroy(): void {
    this.stopLoop()
    if (!this.win.isDestroyed()) this.win.destroy()
  }

  private finishSpeech(id: number, reason: BubbleCloseReason, notifyRenderer: boolean): void {
    const speech = this.speech
    if (!speech || speech.request.id !== id) return
    if (speech.safetyTimer) clearTimeout(speech.safetyTimer)
    this.speech = null
    if (notifyRenderer) this.send(IPC.petLayout, { ...this.getLayout(), bubble: null })
    const now = performance.now()
    if (speech.request.sticky) this.hold('reminder', false)
    this.apply(this.behavior.send({ type: 'quiet' }, now))
    this.refreshWindow()
    speech.onClosed?.(reason)

    const next = this.queue.shift()
    if (next) this.say(next.text, next.options)
    else this.kick()
  }

  /** Tự nói một câu ngẫu nhiên định kỳ (khi đang rảnh). */
  private scheduleChatter(): void {
    if (this.chatTimer) clearTimeout(this.chatTimer)
    this.chatTimer = null
    const minutes = this.settings.chatIntervalMinutes
    if (this.destroyed || minutes <= 0) return
    // Lệch ngẫu nhiên ±20% để không nói đều như đồng hồ.
    const ms = minutes * 60_000 * (0.8 + Math.random() * 0.4)
    this.chatTimer = setTimeout(() => {
      this.chatTimer = null
      const state = this.behavior.state
      if (!this.speech && (state === 'idle' || state === 'walk')) this.speakGroup('idle')
      this.scheduleChatter()
    }, ms)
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
    // Chạy nhanh gấp 3: cập nhật 60 khung/giây để không giật; đi bộ thì 30 là đủ.
    const frame = this.behavior.state === 'walk' && !this.settings.running ? WALK_FRAME_MS : FRAME_MS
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
          if (AIRBORNE.has(effect.from) && effect.to === 'idle') this.hooks.onRest(this)
          // Nói xong mà người dùng vẫn đang rời máy: ngủ tiếp.
          if (effect.from === 'talk' && effect.to === 'idle' && this.userIdle) {
            this.apply(this.behavior.send({ type: 'userIdle' }, performance.now()))
          }
          break
        case 'landed':
          this.sendEffect({ type: 'landed', speed: effect.speed })
          break
        case 'talkStarted':
          this.sendEffect({ type: 'talk' })
          break
        case 'flipStarted':
          this.sendEffect({ type: 'flip', direction: effect.direction, durationMs: effect.durationMs })
          break
      }
    }
    if (moved) this.updateWindow()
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
    const profile = this.layoutProfile()
    const scale = this.scale()
    const plain = worldFor(profile, area, scale)
    // Tắt "Đi sang màn hình khác": chỉ xét màn hình đang đứng, "đi xuyên" khi đó là xuyên trong chính màn hình này.
    const areas = this.settings.crossDisplays ? this.screens.getAllWorkAreas() : [area]
    const base = { ...plain, exits: exitsFor(profile, area, areas, scale, this.settings.wrapDisplays) }
    return this.ledges.length > 0 ? { ...base, surfaces: ledgesForWorld(this.ledges, base) } : base
  }

  /** Gờ cửa sổ mới (cửa sổ di chuyển/đóng/mở): tick ngay nếu đang đứng trên gờ để đi theo hoặc rơi xuống. */
  setLedges(ledges: Surface[]): void {
    this.ledges = ledges
    if (this.behavior.standingOnLedge || this.behavior.state === 'fall') this.kick()
  }

  /** Số gờ nhân vật này đứng được ngay lúc này (trên màn hình của nó), và chiều cao trống cần có phía trên. */
  ledgeInfo(): { usable: number; neededHeadroom: number } {
    const world = this.world()
    const sprite = this.spriteRect()
    return { usable: world.surfaces?.length ?? 0, neededHeadroom: Math.round(sprite.height * (1 - HEADROOM_CLIP)) }
  }

  get standingOnLedge(): boolean {
    return this.behavior.standingOnLedge
  }

  private spriteRect(): Rect {
    return boundsForFoot(this.layoutProfile(), this.behavior.foot, this.scale())
  }

  private bubblePlacement(sprite: Rect): ReturnType<typeof placeBubble> | null {
    const size = this.speech?.size
    if (!size) return null
    return placeBubble(sprite, size, this.screens.getWorkAreaNear(this.behavior.foot))
  }

  /** Bounds cửa sổ: ảnh, cộng bong bóng nếu đang nói. */
  private computeBounds(): Rect {
    const sprite = this.spriteRect()
    return this.bubblePlacement(sprite)?.window ?? sprite
  }

  /** Đặt bounds trước, rồi mới báo bố cục mới cho renderer (cửa sổ đã đủ chỗ khi renderer vẽ). */
  private updateWindow(): void {
    this.applyBounds(this.computeBounds())
    this.sendLayoutIfChanged()
  }

  private initialFoot(profile: CharacterProfile, remembered?: Point): Point {
    for (const candidate of [remembered, profile.position]) {
      if (candidate && this.screens.isPointVisible(candidate)) return candidate
    }
    return defaultFoot(profile, this.screens.getPrimaryWorkArea(), 24 + this.slot * 160)
  }

  private refreshWindow(): void {
    this.updateWindow()
    this.sendView()
  }

  private applyBounds(bounds: Rect): void {
    if (!this.win || this.win.isDestroyed()) return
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
    this.win.setBounds(bounds)
    // Sang màn hình khác (có thể khác DPI): Windows đổi DPI của cửa sổ SAU lần đặt đầu tiên và tự co giãn
    // kích thước theo tỉ lệ cũ. Đặt lại lần nữa để kích thước DIP đúng trên màn hình mới.
    const displayId = this.screens.displayIdAt({ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 })
    if (displayId !== this.lastDisplayId) {
      if (this.lastDisplayId !== null) this.win.setBounds(bounds)
      this.lastDisplayId = displayId
    }
  }

  private sendLayoutIfChanged(): void {
    const layout = this.getLayout()
    const key = JSON.stringify(layout)
    if (key === this.lastLayoutKey) return
    this.lastLayoutKey = key
    this.send(IPC.petLayout, layout)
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
    if (this.chatTimer) clearTimeout(this.chatTimer)
    this.chatTimer = null
    if (this.speech?.safetyTimer) clearTimeout(this.speech.safetyTimer)
  }
}
