// Máy trạng thái hành vi của nhân vật. Thuần TypeScript, không phụ thuộc Electron:
// thời gian (`now`, ms) và hình học thế giới (`World`) đều được truyền vào, nên test được
// hoàn toàn bằng Vitest với số ngẫu nhiên giả lập.
//
// Trạng thái:
//   idle  – đứng yên, tới hạn thì quyết định đi tiếp hay đứng tiếp
//   walk  – đi ngang trên mặt sàn
//   talk  – đang phản ứng/nói (Phase 3 thêm bong bóng thoại)
//   drag  – đang bị kéo bằng chuột
//   fall  – rơi tự do cho tới khi chạm sàn
//   sleep – ngủ khi người dùng rảnh lâu
import type { Point } from '../../shared/types'

export type PetState = 'idle' | 'walk' | 'talk' | 'drag' | 'fall' | 'sleep'

/** 1 = nhìn sang phải, -1 = nhìn sang trái. */
export type Facing = 1 | -1

/** Giới hạn di chuyển của điểm chân (DIP), tính từ workArea và kích thước nhân vật. */
export interface World {
  minX: number
  maxX: number
  /** Toạ độ y của điểm chân khi đứng trên sàn (mép dưới workArea = mặt taskbar). */
  floorY: number
  /** Điểm chân không được cao hơn mức này (đỉnh ảnh chạm mép trên workArea). */
  minY: number
  /** Các bề mặt đứng được ngoài sàn (mép trên cửa sổ khác), toạ độ điểm chân. */
  surfaces?: Surface[]
}

/** Một đoạn nằm ngang nhân vật đứng được. */
export interface Surface {
  /** Cùng id = cùng một cửa sổ (một cửa sổ có thể bị che thành nhiều đoạn). */
  id: string
  x1: number
  x2: number
  y: number
  /** Mép trái của cả cửa sổ: dùng để biết cửa sổ dịch ngang bao nhiêu (nhân vật đi theo). */
  originX: number
}

const FLOOR_ID = 'floor'

export interface BehaviorConfig {
  wanderEnabled: boolean
  /** Tốc độ đi, DIP/giây. */
  walkSpeed: number
  /** Gia tốc rơi, DIP/giây². */
  gravity: number
  maxFallSpeed: number
  talkDurationMs: number
  idleMinMs: number
  idleMaxMs: number
  /** Xác suất bắt đầu đi khi hết thời gian đứng yên. */
  walkChance: number
  walkMinDistance: number
  walkMaxDistance: number
  /** Xác suất nhảy khỏi mép khi đi tới cuối một gờ cửa sổ. */
  edgeHopChance: number
}

export const DEFAULT_BEHAVIOR: BehaviorConfig = {
  wanderEnabled: true,
  walkSpeed: 60,
  gravity: 2600,
  maxFallSpeed: 2400,
  talkDurationMs: 1500,
  idleMinMs: 2500,
  idleMaxMs: 7000,
  walkChance: 0.6,
  walkMinDistance: 80,
  walkMaxDistance: 420,
  edgeHopChance: 0.35
}

export type BehaviorEvent =
  /** Nói/phản ứng trong `durationMs` (không truyền thì dùng talkDurationMs). Đứng yên trong lúc nói. */
  | { type: 'talk'; durationMs?: number }
  | { type: 'dragStart' }
  | { type: 'dragMove'; foot: Point }
  | { type: 'dragEnd' }
  | { type: 'userIdle' }
  | { type: 'userActive' }
  | { type: 'configure'; config: Partial<BehaviorConfig> }
  /** Ngừng nói sớm (bong bóng bị đóng trước thời hạn). */
  | { type: 'quiet' }
  /** Giữ nhân vật đứng yên (vd. khi menu chuột phải đang mở). */
  | { type: 'hold'; held: boolean }

export type BehaviorEffect =
  | { type: 'stateChanged'; from: PetState; to: PetState }
  | { type: 'facingChanged'; facing: Facing }
  | { type: 'moved' }
  /** Vừa chạm sàn. `speed`: vận tốc lúc chạm (DIP/s), dùng cho hiệu ứng co giãn. */
  | { type: 'landed'; speed: number }
  /** Bắt đầu một lượt nói/phản ứng (kể cả khi đang nói dở). */
  | { type: 'talkStarted' }

/** Độ lệch cho phép khi so sánh với mặt sàn (DIP). */
const FLOOR_EPSILON = 0.5
/** Bước thời gian tối đa mỗi tick, tránh "dịch chuyển tức thời" sau khi máy bị treo. */
const MAX_DT = 0.05
/** Thời gian đứng ngẩn ra sau khi tiếp đất / thức dậy. */
const SETTLE_MS = 900

export class PetBehavior {
  private _state: PetState = 'idle'
  private _foot: Point
  private _facing: Facing
  private config: BehaviorConfig
  /** Mốc thời gian kết thúc trạng thái hiện tại (idle/talk). */
  private stateUntil: number
  private lastTick: number
  private fallSpeed = 0
  private walkRemaining = 0
  private held = false
  /** Bề mặt đang đứng (sàn hoặc gờ cửa sổ). */
  private support: { id: string; originX: number } | null = null
  private effects: BehaviorEffect[] = []

  constructor(
    initial: { foot: Point; facing?: Facing },
    config: Partial<BehaviorConfig> = {},
    now = 0,
    private readonly random: () => number = Math.random
  ) {
    this._foot = { ...initial.foot }
    this._facing = initial.facing ?? 1
    this.config = { ...DEFAULT_BEHAVIOR, ...config }
    this.lastTick = now
    this.stateUntil = now + this.randomIdleMs()
  }

  get state(): PetState {
    return this._state
  }

  get foot(): Point {
    return { ...this._foot }
  }

  get facing(): Facing {
    return this._facing
  }

  /** Đang đứng trên gờ cửa sổ (không phải sàn). */
  get standingOnLedge(): boolean {
    return this._state !== 'fall' && this._state !== 'drag' && this.onLedge()
  }

  getConfig(): BehaviorConfig {
    return { ...this.config }
  }

  /** Xử lý sự kiện từ bên ngoài (chuột, hệ thống, cài đặt). */
  send(event: BehaviorEvent, now: number): BehaviorEffect[] {
    switch (event.type) {
      case 'talk':
        if (this._state === 'drag' || this._state === 'fall') break
        this.enter('talk', now)
        this.stateUntil = now + (event.durationMs ?? this.config.talkDurationMs)
        this.effects.push({ type: 'talkStarted' })
        break

      case 'dragStart':
        this.fallSpeed = 0
        this.walkRemaining = 0
        this.support = null
        this.enter('drag', now)
        break

      case 'dragMove':
        if (this._state !== 'drag') break
        if (event.foot.x !== this._foot.x || event.foot.y !== this._foot.y) {
          const dx = event.foot.x - this._foot.x
          // Kéo đủ mạnh sang một bên thì quay mặt theo hướng kéo.
          if (Math.abs(dx) > 2) this.setFacing(dx > 0 ? 1 : -1)
          this._foot = { ...event.foot }
          this.effects.push({ type: 'moved' })
        }
        break

      case 'dragEnd':
        if (this._state !== 'drag') break
        this.fallSpeed = 0
        // Luôn chuyển sang rơi; tick kế tiếp sẽ tiếp đất ngay nếu đã ở trên sàn.
        this.enter('fall', now)
        break

      case 'userIdle':
        if (this._state === 'idle' || this._state === 'walk') this.enter('sleep', now)
        break

      case 'userActive':
        if (this._state === 'sleep') {
          this.enter('idle', now)
          this.stateUntil = now + SETTLE_MS
        }
        break

      case 'quiet':
        if (this._state === 'talk') this.enterIdle(now)
        break

      case 'hold':
        this.held = event.held
        if (this.held && this._state === 'walk') this.enterIdle(now)
        break

      case 'configure':
        this.config = { ...this.config, ...event.config }
        if (!this.config.wanderEnabled && this._state === 'walk') this.enter('idle', now)
        break
    }
    this.lastTick = Math.max(this.lastTick, now)
    return this.flush()
  }

  /** Tiến thời gian tới `now` trong thế giới `world`. */
  tick(now: number, world: World): BehaviorEffect[] {
    const dt = Math.min(MAX_DT, Math.max(0, (now - this.lastTick) / 1000))
    this.lastTick = now

    if (this._state !== 'drag') this.keepInsideWorld(world, now)

    switch (this._state) {
      case 'idle':
        if (now >= this.stateUntil) this.decideNext(now, world)
        break

      case 'walk': {
        const [lo, hi] = this.walkBounds(world)
        const step = Math.min(this.walkRemaining, this.config.walkSpeed * dt)
        const nextX = this._foot.x + this._facing * step
        const clampedX = Math.min(hi, Math.max(lo, nextX))
        if (clampedX !== this._foot.x) {
          this._foot.x = clampedX
          this.effects.push({ type: 'moved' })
        }
        this.walkRemaining -= step
        const hitEdge = clampedX !== nextX
        if (hitEdge && this.onLedge() && this.random() < this.config.edgeHopChance) {
          // Bước qua mép gờ cửa sổ: không còn chỗ đứng nên rơi xuống.
          this._foot.x = Math.min(world.maxX, Math.max(world.minX, this._facing === 1 ? hi + 1 : lo - 1))
          this.effects.push({ type: 'moved' })
          this.startFalling(now)
        } else if (this.walkRemaining <= 0 || hitEdge) {
          this.enterIdle(now)
        }
        break
      }

      case 'talk':
        if (now >= this.stateUntil) this.enterIdle(now)
        break

      case 'fall': {
        this.fallSpeed = Math.min(this.config.maxFallSpeed, this.fallSpeed + this.config.gravity * dt)
        const nextY = this._foot.y + this.fallSpeed * dt
        // Bề mặt cao nhất nằm giữa vị trí hiện tại và vị trí kế tiếp, ngay dưới chân.
        const landing = this.allSurfaces(world)
          .filter(
            (s) =>
              this._foot.x >= s.x1 - FLOOR_EPSILON &&
              this._foot.x <= s.x2 + FLOOR_EPSILON &&
              s.y >= this._foot.y - FLOOR_EPSILON &&
              s.y <= nextY + FLOOR_EPSILON
          )
          .sort((a, b) => a.y - b.y)[0]
        if (landing) {
          this._foot.y = landing.y
          this.support = { id: landing.id, originX: landing.originX }
          this.effects.push({ type: 'moved' }, { type: 'landed', speed: this.fallSpeed })
          this.fallSpeed = 0
          this.enter('idle', now)
          this.stateUntil = now + SETTLE_MS
        } else {
          this._foot.y = nextY
          this.effects.push({ type: 'moved' })
        }
        break
      }

      case 'drag':
      case 'sleep':
        break
    }
    return this.flush()
  }

  /**
   * Bao lâu nữa cần tick tiếp (ms).
   * 0 = tick ở frame kế tiếp (đang chuyển động); Infinity = chỉ thức dậy khi có sự kiện.
   */
  nextTickDelay(now: number): number {
    switch (this._state) {
      case 'walk':
      case 'fall':
      case 'drag':
        return 0
      case 'idle':
      case 'talk':
        return Math.max(0, this.stateUntil - now)
      case 'sleep':
        return Infinity
    }
  }

  /** Nhân vật đang chuyển động cần cập nhật theo frame. */
  isAnimating(): boolean {
    return this.nextTickDelay(this.lastTick) === 0
  }

  // ---------- nội bộ ----------

  /** Sàn hoặc màn hình thay đổi: giữ nhân vật trong vùng hợp lệ. */
  private keepInsideWorld(world: World, now: number): void {
    const x = Math.min(world.maxX, Math.max(world.minX, this._foot.x))
    if (x !== this._foot.x) {
      this._foot.x = x
      this.effects.push({ type: 'moved' })
    }
    if (this._foot.y < world.minY) {
      // Ở trên mép trên vùng làm việc (vd. màn hình vừa bị rút): đưa vào trong rồi rơi xuống.
      this._foot.y = world.minY
      this.effects.push({ type: 'moved' })
    }
    if (this._state === 'fall') return
    if (this._foot.y > world.floorY + FLOOR_EPSILON) {
      // Sàn dâng lên (vd. taskbar cao hơn): đặt lại lên sàn.
      this._foot.y = world.floorY
      this.support = { id: FLOOR_ID, originX: world.minX }
      this.effects.push({ type: 'moved' })
      return
    }

    // Đang đứng trên gờ cửa sổ: đi theo cửa sổ khi nó bị kéo/đổi cỡ; gờ biến mất (đóng, thu nhỏ, bị che) thì rơi.
    if (this.support && this.support.id !== FLOOR_ID) {
      const id = this.support.id
      const segments = (world.surfaces ?? []).filter((s) => s.id === id)
      const dx = segments[0] ? segments[0].originX - this.support.originX : 0
      const x = Math.min(world.maxX, Math.max(world.minX, this._foot.x + dx))
      const segment = segments.find((s) => x >= s.x1 - FLOOR_EPSILON && x <= s.x2 + FLOOR_EPSILON)
      if (segment) {
        if (x !== this._foot.x || segment.y !== this._foot.y) {
          this._foot = { x, y: segment.y }
          this.effects.push({ type: 'moved' })
        }
        this.support = { id, originX: segment.originX }
        return
      }
      this.startFalling(now)
      return
    }

    const under = this.surfaceAt(world, this._foot.x, this._foot.y)
    if (under) this.support = { id: under.id, originX: under.originX }
    else this.startFalling(now) // sàn biến mất bên dưới (vd. taskbar tự ẩn, đổi màn hình)
  }

  private startFalling(now: number): void {
    this.support = null
    this.fallSpeed = 0
    this.enter('fall', now)
  }

  private allSurfaces(world: World): Surface[] {
    return [
      ...(world.surfaces ?? []),
      { id: FLOOR_ID, x1: world.minX, x2: world.maxX, y: world.floorY, originX: world.minX }
    ]
  }

  private surfaceAt(world: World, x: number, y: number): Surface | undefined {
    return this.allSurfaces(world).find(
      (s) => Math.abs(s.y - y) <= FLOOR_EPSILON && x >= s.x1 - FLOOR_EPSILON && x <= s.x2 + FLOOR_EPSILON
    )
  }

  private onLedge(): boolean {
    return this.support !== null && this.support.id !== FLOOR_ID
  }

  /** Khoảng điểm chân được đi trên bề mặt hiện tại. */
  private walkBounds(world: World): [number, number] {
    if (!this.onLedge()) return [world.minX, world.maxX]
    const s = this.surfaceAt(world, this._foot.x, this._foot.y)
    if (!s) return [world.minX, world.maxX]
    return [Math.max(world.minX, s.x1), Math.min(world.maxX, s.x2)]
  }

  private decideNext(now: number, world: World): void {
    if (this.held || !this.config.wanderEnabled || this.random() >= this.config.walkChance) {
      this.stateUntil = now + this.randomIdleMs()
      return
    }
    const [lo, hi] = this.walkBounds(world)
    const roomLeft = this._foot.x - lo
    const roomRight = hi - this._foot.x
    const min = this.config.walkMinDistance
    let direction: Facing
    if (roomLeft < min && roomRight < min && this.onLedge()) {
      // Gờ cửa sổ quá ngắn: đi tới mép rồi (có thể) nhảy xuống.
      direction = roomLeft > roomRight ? -1 : 1
      this.walkRemaining = (direction === 1 ? roomRight : roomLeft) + 1
      this.setFacing(direction)
      this.enter('walk', now)
      return
    }
    if (roomLeft < min && roomRight < min) {
      // Không đủ chỗ để đi: đứng tiếp.
      this.stateUntil = now + this.randomIdleMs()
      return
    } else if (roomLeft < min) direction = 1
    else if (roomRight < min) direction = -1
    else direction = this.random() < 0.5 ? -1 : 1

    const room = direction === 1 ? roomRight : roomLeft
    const wanted = min + this.random() * (this.config.walkMaxDistance - min)
    this.walkRemaining = Math.min(room, wanted)
    this.setFacing(direction)
    this.enter('walk', now)
  }

  private enterIdle(now: number): void {
    this.enter('idle', now)
    this.stateUntil = now + this.randomIdleMs()
  }

  private enter(next: PetState, now: number): void {
    this.lastTick = Math.max(this.lastTick, now)
    if (next === this._state) return
    const from = this._state
    this._state = next
    this.effects.push({ type: 'stateChanged', from, to: next })
  }

  private setFacing(facing: Facing): void {
    if (facing === this._facing) return
    this._facing = facing
    this.effects.push({ type: 'facingChanged', facing })
  }

  private randomIdleMs(): number {
    const { idleMinMs, idleMaxMs } = this.config
    return idleMinMs + this.random() * (idleMaxMs - idleMinMs)
  }

  private flush(): BehaviorEffect[] {
    const out = this.effects
    this.effects = []
    return out
  }
}
