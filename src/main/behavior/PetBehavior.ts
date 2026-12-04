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
//   jump  – nhảy theo quỹ đạo parabol lên một gờ cửa sổ ở trên (tự leo)
//   fly   – bay lên cao, lượn một lúc rồi rơi xuống như rơi tự do (đáp được lên gờ cửa sổ)
//   flip  – nhảy lên, lộn một vòng trên không rồi đáp xuống gần chỗ cũ
//   sleep – ngủ khi người dùng rảnh lâu
import type { Point } from '../../shared/types'

export type PetState = 'idle' | 'walk' | 'talk' | 'drag' | 'fall' | 'sleep' | 'jump' | 'fly' | 'flip'

/** Động tác biểu diễn: bay hoặc nhào lộn. */
export type Trick = 'fly' | 'flip'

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
  /** Lối sang màn hình kề bên trái/phải (chỉ dùng khi đang đứng trên sàn). */
  exits?: { left?: WorldExit; right?: WorldExit }
}

/** Lối sang màn hình kề bên. */
export interface WorldExit {
  /** Điểm chân ở mép gần của màn hình kề (minX nếu bên phải, maxX nếu bên trái). */
  x: number
  /** Sàn của màn hình kề. */
  floorY: number
  /** true: sàn hiện tại nằm trong màn hình kề nên đi thẳng qua được; false: phải nhảy sang. */
  walk: boolean
  /** Lối xuyên mép ngoài cùng: đi tới mép thì xuất hiện ngay ở mép đối diện (màn hình xa nhất phía bên kia). */
  wrap?: boolean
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
  /** Xác suất tự nhảy lên gờ cửa sổ gần đó mỗi lần quyết định (0 = không bao giờ tự leo). */
  climbChance: number
  /** Nhảy lên cao tối đa bao nhiêu DIP so với chân hiện tại. */
  jumpMaxRise: number
  /** Nhảy ngang tối đa bao nhiêu DIP tới mép gần nhất của gờ. */
  jumpMaxReach: number
  /** Xác suất tự bay mỗi lần quyết định khi đứng yên (0 = không bao giờ). */
  flyChance: number
  /** Xác suất tự nhào lộn mỗi lần quyết định khi đứng yên (0 = không bao giờ). */
  flipChance: number
  /** Chạy liên tục: nhanh gấp RUN_SPEED_FACTOR lần tốc độ đi, gần như không đứng nghỉ, tới mép thì quay đầu. */
  running: boolean
}

/** Xác suất tự leo khi bật tính năng (dùng ở PetWindow). */
export const CLIMB_CHANCE = 0.4
/** Xác suất tự bay / tự nhào lộn khi bật tính năng (dùng ở PetWindow). */
export const FLY_CHANCE = 0.1
export const FLIP_CHANCE = 0.1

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
  edgeHopChance: 0.35,
  climbChance: 0,
  // Nhân vật hoạt hình nên nhảy rất cao được: cửa sổ thường nằm cách sàn taskbar vài trăm DIP.
  jumpMaxRise: 640,
  jumpMaxReach: 420,
  flyChance: 0,
  flipChance: 0,
  running: false
}

/** Chạy nhanh gấp mấy lần đi bộ. */
export const RUN_SPEED_FACTOR = 3
/** Khi chạy: nghỉ chừng này (ms) giữa hai lượt chạy (vd. lúc quay đầu ở mép màn hình). */
const RUN_PAUSE_MS = 250
/**
 * Đang chạy thì động tác xảy ra giữa chừng: mỗi giây có xác suất flyChance × RUN_FLY_RATE (bay) và
 * flipChance × RUN_FLIP_RATE (nhào lộn). Với chance 0.1: bay khoảng 30 giây một lần, lộn khoảng 12 giây một lần.
 */
const RUN_FLY_RATE = 0.3
const RUN_FLIP_RATE = 0.8

/** Nhảy vọt qua mép gờ thêm chừng này (DIP) rồi mới rơi xuống gờ: nhìn tự nhiên hơn là vừa chạm tới đã đáp. */
const JUMP_OVERSHOOT = 36
/** Sàn bên màn hình kề cao hơn chân quá chừng này (DIP) thì nhảy lên, thấp hơn thì đặt thẳng lên. */
const STEP_UP = 24
/** Nhảy lên sàn cao hơn: đáp cách chỗ đứng chừng này theo hướng đang đi. */
const HOP_ACROSS = 40
/** Bay: lên cao từ FLY_MIN_RISE tới FLY_MAX_RISE (DIP) so với chân, không quá mép trên vùng làm việc. */
const FLY_MIN_RISE = 250
const FLY_MAX_RISE = 550
/** Chỗ trống phía trên ít hơn mức này (DIP) thì thôi bay. */
const FLY_MIN_ROOM = 80
/** Tốc độ bay lên (DIP/giây). Lượn xong thì rơi tự do như khi thả nhân vật. */
const FLY_UP_SPEED = 220
/** Thời gian lượn trên cao (ms). */
const FLY_HOVER_MIN_MS = 3500
const FLY_HOVER_MAX_MS = 7000
/** Tốc độ trôi ngang khi bay, tính theo tốc độ đi. */
const FLY_DRIFT = 0.8
/** Nhào lộn: thời gian một vòng (khớp với animation xoay ở renderer, nhận qua hiệu ứng flipStarted). */
export const FLIP_DURATION_MS = 750
/** Độ cao đỉnh cú nhào lộn (DIP) và quãng nhích tới trước. */
const FLIP_HEIGHT = 120
const FLIP_ADVANCE = 36
/** Gờ thấp hơn mức này so với chân thì không cần nhảy. */
const MIN_CLIMB_RISE = 24
/** Chừa mép gờ khi chọn điểm đáp (DIP), để không đáp sát mép rồi rơi ngay. */
const LEDGE_MARGIN = 24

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
  /** Làm động tác ngay (từ menu chuột phải). Chỉ khi đang đứng, đi hoặc nói. */
  | { type: 'trick'; trick: Trick }

export type BehaviorEffect =
  | { type: 'stateChanged'; from: PetState; to: PetState }
  | { type: 'facingChanged'; facing: Facing }
  | { type: 'moved' }
  /** Vừa chạm sàn. `speed`: vận tốc lúc chạm (DIP/s), dùng cho hiệu ứng co giãn. */
  | { type: 'landed'; speed: number }
  /** Bắt đầu một lượt nói/phản ứng (kể cả khi đang nói dở). */
  | { type: 'talkStarted' }
  /** Bắt đầu lộn một vòng: renderer xoay ảnh theo `direction` trong `durationMs`. */
  | { type: 'flipStarted'; direction: Facing; durationMs: number }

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
  /** Vận tốc ngang khi nhảy (DIP/giây). */
  private velX = 0
  private walkRemaining = 0
  private held = false
  /** Bề mặt đang đứng (sàn hoặc gờ cửa sổ). */
  private support: { id: string; originX: number } | null = null
  /** Động tác được yêu cầu từ ngoài, thực hiện ở tick kế tiếp (cần World). */
  private pendingTrick: Trick | null = null
  private fly: { phase: 'up' | 'hover'; targetY: number; hoverUntil: number } | null = null
  private flip: { start: number; from: Point; toX: number; height: number } | null = null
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
    return !this.airborne() && this._state !== 'drag' && this.onLedge()
  }

  getConfig(): BehaviorConfig {
    return { ...this.config }
  }

  /** Xử lý sự kiện từ bên ngoài (chuột, hệ thống, cài đặt). */
  send(event: BehaviorEvent, now: number): BehaviorEffect[] {
    switch (event.type) {
      case 'talk':
        if (this._state === 'drag' || this.airborne()) break
        this.enter('talk', now)
        this.stateUntil = now + (event.durationMs ?? this.config.talkDurationMs)
        this.effects.push({ type: 'talkStarted' })
        break

      case 'dragStart':
        this.fly = null
        this.flip = null
        this.pendingTrick = null
        this.fallSpeed = 0
        this.velX = 0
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

      case 'trick':
        if (this._state !== 'idle' && this._state !== 'walk' && this._state !== 'talk') break
        this.pendingTrick = event.trick
        this.enter('idle', now)
        this.stateUntil = now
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
        if (now >= this.stateUntil) {
          const trick = this.pendingTrick
          this.pendingTrick = null
          if (trick === 'fly') this.startFly(now, world)
          else if (trick === 'flip') this.startFlip(now, world)
          else this.decideNext(now, world)
        }
        break

      case 'fly':
        this.tickFly(now, dt, world)
        break

      case 'flip':
        this.tickFlip(now, world)
        break

      case 'walk': {
        const [lo, hi] = this.walkBounds(world)
        if (this.config.running && this.maybeTrickWhileRunning(now, dt, world)) break
        const step = Math.min(this.walkRemaining, this.moveSpeed() * dt)
        const nextX = this._foot.x + this._facing * step
        const clampedX = Math.min(hi, Math.max(lo, nextX))
        if (clampedX !== this._foot.x) {
          this._foot.x = clampedX
          this.effects.push({ type: 'moved' })
        }
        this.walkRemaining -= step
        const hitEdge = clampedX !== nextX
        const exit = hitEdge && !this.onLedge() ? (this._facing === 1 ? world.exits?.right : world.exits?.left) : undefined
        if (exit?.wrap) {
          // Đi xuyên mép ngoài cùng: hiện ra ở mép bên kia rồi đi tiếp theo hướng cũ.
          this._foot = { x: exit.x, y: exit.floorY }
          this.support = { id: FLOOR_ID, originX: exit.x }
          this.effects.push({ type: 'moved' })
        } else if (exit && !exit.walk) {
          // Màn hình kề lệch độ cao: nhảy sang sàn bên đó.
          this.startJump(now, { x: exit.x, y: exit.floorY })
        } else if (hitEdge && this.onLedge() && this.random() < this.config.edgeHopChance) {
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
        const landing = this.findLanding(world, this._foot.x, this._foot.y, nextY)
        if (landing) this.land(landing, now)
        else {
          this._foot.y = nextY
          this.effects.push({ type: 'moved' })
        }
        break
      }

      case 'jump': {
        this.fallSpeed = Math.min(this.config.maxFallSpeed, this.fallSpeed + this.config.gravity * dt)
        const [minX, maxX] = this.xRange(world)
        const nextX = Math.min(maxX, Math.max(minX, this._foot.x + this.velX * dt))
        const nextY = this._foot.y + this.fallSpeed * dt
        // Đang bay lên thì xuyên qua mọi gờ; chỉ đáp xuống khi đã qua đỉnh quỹ đạo và đang rơi.
        const landing = this.fallSpeed > 0 ? this.findLanding(world, nextX, this._foot.y, nextY) : undefined
        if (landing) {
          this._foot.x = nextX
          this.land(landing, now)
        } else {
          this._foot = { x: nextX, y: nextY }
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
      case 'jump':
      case 'fly':
      case 'flip':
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
    // Đang rơi thì phải nằm trên sàn (kể cả vừa sang màn hình kề cao hơn, chân còn ở dải mép) để chắc chắn đáp xuống.
    const [minX, maxX] =
      this._state === 'fall' ? this.floorRange(world) : this.xRange(world)
    const x = Math.min(maxX, Math.max(minX, this._foot.x))
    if (x !== this._foot.x) {
      this._foot.x = x
      this.effects.push({ type: 'moved' })
    }
    if (this._foot.y < world.minY) {
      // Ở trên mép trên vùng làm việc (vd. màn hình vừa bị rút): đưa vào trong rồi rơi xuống.
      this._foot.y = world.minY
      this.effects.push({ type: 'moved' })
    }
    const descending = this._state === 'fall' || (this._state === 'jump' && this.fallSpeed > 0)
    if (descending && this._foot.y > world.floorY + FLOOR_EPSILON) {
      // Lưới an toàn: đang rơi (hoặc nhảy xuống) mà đã quá sàn, vd. ở dải mép nối hai màn hình ngoài khoảng x của sàn,
      // thì đáp xuống sàn ngay thay vì rơi mãi ra ngoài màn hình.
      const [lo, hi] = this.floorRange(world)
      this._foot.x = Math.min(hi, Math.max(lo, this._foot.x))
      this.land({ id: FLOOR_ID, x1: lo, x2: hi, y: world.floorY, originX: world.minX }, now)
      return
    }
    if (this.airborne()) return
    if (this._foot.y > world.floorY + FLOOR_EPSILON) {
      // Vừa đi qua mép nối sang màn hình kề có sàn cao hơn hẳn (chân còn ở dải mép, ngoài [minX, maxX]): nhảy lên
      // thay vì dịch tức thời. Sàn đổi vì lý do khác (taskbar cao lên) thì đặt thẳng lên như cũ.
      const justCrossed = this._foot.x < world.minX || this._foot.x > world.maxX
      if (justCrossed && this._foot.y - world.floorY > STEP_UP && this._state !== 'sleep') {
        const [lo, hi] = this.floorRange(world)
        this.startJump(now, { x: Math.min(hi, Math.max(lo, this._foot.x + this._facing * HOP_ACROSS)), y: world.floorY })
        return
      }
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
    this.velX = 0
    this.enter('fall', now)
  }

  /** Bề mặt cao nhất nằm giữa độ cao hiện tại và độ cao kế tiếp, ngay dưới chân tại cột `x`. */
  private findLanding(world: World, x: number, fromY: number, toY: number): Surface | undefined {
    return this.allSurfaces(world)
      .filter(
        (s) =>
          x >= s.x1 - FLOOR_EPSILON &&
          x <= s.x2 + FLOOR_EPSILON &&
          s.y >= fromY - FLOOR_EPSILON &&
          s.y <= toY + FLOOR_EPSILON
      )
      .sort((a, b) => a.y - b.y)[0]
  }

  /** Đang ở trên không (không bám bề mặt nào). */
  private airborne(): boolean {
    return this._state === 'fall' || this._state === 'jump' || this._state === 'fly' || this._state === 'flip'
  }

  /** Bay lên tới độ cao ngẫu nhiên (không quá mép trên vùng làm việc), trôi ngang theo hướng đang nhìn. */
  private startFly(now: number, world: World): void {
    const room = this._foot.y - world.minY
    if (room < FLY_MIN_ROOM) {
      this.enterIdle(now)
      return
    }
    const rise = Math.min(room, FLY_MIN_RISE + this.random() * (FLY_MAX_RISE - FLY_MIN_RISE))
    this.fly = { phase: 'up', targetY: this._foot.y - rise, hoverUntil: 0 }
    this.velX = this._facing * this.moveSpeed() * FLY_DRIFT
    this.fallSpeed = 0
    this.support = null
    this.enter('fly', now)
  }

  private tickFly(now: number, dt: number, world: World): void {
    const fly = this.fly
    if (!fly) {
      this.startFalling(now)
      return
    }
    // Trôi ngang. Tới mép: có màn hình kề thì bay sang (tick sau World đổi theo vị trí chân), có lối xuyên mép
    // ngoài cùng thì hiện ra ở mép bên kia ở cùng độ cao so với sàn, không có gì thì quay đầu.
    const [lo, hi] = this.xRange(world)
    let x = this._foot.x + this.velX * dt
    if (x >= hi || x <= lo) {
      const exit = x >= hi ? world.exits?.right : world.exits?.left
      if (exit?.wrap) {
        const dy = exit.floorY - world.floorY
        x = exit.x
        this._foot.y += dy
        fly.targetY += dy
      } else {
        x = Math.min(hi, Math.max(lo, x))
        if (!exit) {
          this.velX = -this.velX
          this.setFacing(this.velX > 0 ? 1 : -1)
        }
      }
    }
    let y = this._foot.y
    if (fly.phase === 'up') {
      y = Math.max(fly.targetY, y - FLY_UP_SPEED * dt)
      if (y <= fly.targetY) {
        fly.phase = 'hover'
        fly.hoverUntil = now + FLY_HOVER_MIN_MS + this.random() * (FLY_HOVER_MAX_MS - FLY_HOVER_MIN_MS)
      }
    } else if (now >= fly.hoverUntil) {
      // Lượn xong: rơi tự do, cùng gia tốc với khi thả nhân vật từ trên cao.
      this.fly = null
      this.startFalling(now)
      return
    }
    if (x !== this._foot.x || y !== this._foot.y) {
      this._foot = { x, y }
      this.effects.push({ type: 'moved' })
    }
  }

  /** Nhảy thẳng lên, lộn một vòng rồi đáp xuống cách chỗ cũ một chút theo hướng đang nhìn. */
  private startFlip(now: number, world: World): void {
    const height = Math.min(FLIP_HEIGHT, this._foot.y - world.minY)
    if (height < FLIP_HEIGHT / 3) {
      this.enterIdle(now)
      return
    }
    // Đang chạy: lộn mà vẫn lao tới với tốc độ chạy. Hướng đó có lối xuyên mép thì không chặn ở mép (lộn xuyên qua).
    const advance = this.config.running ? (this.moveSpeed() * FLIP_DURATION_MS) / 1000 : FLIP_ADVANCE
    const [lo, hi] = this.walkBounds(world)
    const exit = this.onLedge() ? undefined : this._facing === 1 ? world.exits?.right : world.exits?.left
    const wanted = this._foot.x + this._facing * advance
    const toX = exit?.wrap ? wanted : Math.min(hi, Math.max(lo, wanted))
    this.flip = { start: now, from: { ...this._foot }, toX, height }
    this.support = null
    this.enter('flip', now)
    this.effects.push({ type: 'flipStarted', direction: this._facing, durationMs: FLIP_DURATION_MS })
  }

  private tickFlip(now: number, world: World): void {
    const flip = this.flip
    if (!flip) {
      this.startFalling(now)
      return
    }
    const p = Math.min(1, (now - flip.start) / FLIP_DURATION_MS)
    // Parabol theo thời gian: đỉnh ở giữa, về lại độ cao ban đầu khi p = 1.
    let x = flip.from.x + (flip.toX - flip.from.x) * p
    // Lộn qua mép ngoài cùng: dời cả quỹ đạo sang mép bên kia (và sàn bên đó), lộn tiếp từ đó.
    const [lo, hi] = this.floorRange(world)
    const exit = x > hi ? world.exits?.right : x < lo ? world.exits?.left : undefined
    if (exit?.wrap) {
      const dx = exit.x - (x > hi ? hi : lo)
      flip.from = { x: flip.from.x + dx, y: flip.from.y + exit.floorY - world.floorY }
      flip.toX += dx
      x += dx
    }
    const y = flip.from.y - 4 * flip.height * p * (1 - p)
    this._foot = { x, y }
    this.effects.push({ type: 'moved' })
    if (p < 1) return
    this.flip = null
    const surface = this.surfaceAt(world, x, y)
    if (surface) {
      // Vận tốc lúc chạm của parabol trên, để renderer nhún khi tiếp đất.
      this.fallSpeed = (4 * flip.height) / (FLIP_DURATION_MS / 1000)
      this.land(surface, now)
    } else {
      this.startFalling(now) // gờ đã biến mất trong lúc lộn
    }
  }

  private land(surface: Surface, now: number): void {
    this._foot.y = surface.y
    this.support = { id: surface.id, originX: surface.originX }
    this.effects.push({ type: 'moved' }, { type: 'landed', speed: this.fallSpeed })
    this.fallSpeed = 0
    this.velX = 0
    this.enter('idle', now)
    this.stateUntil = now + (this.config.running && this.config.wanderEnabled ? RUN_PAUSE_MS : SETTLE_MS)
  }

  /** Tốc độ ngang hiện tại (DIP/giây): đi bộ, hoặc nhanh gấp RUN_SPEED_FACTOR khi chạy. */
  private moveSpeed(): number {
    return this.config.running ? this.config.walkSpeed * RUN_SPEED_FACTOR : this.config.walkSpeed
  }

  /** Đang chạy: thỉnh thoảng bay lên hoặc lộn một vòng mà không dừng lại. Trả về true nếu đã bắt đầu động tác. */
  private maybeTrickWhileRunning(now: number, dt: number, world: World): boolean {
    if (this.held || !this.config.wanderEnabled) return false
    if (this.config.flyChance > 0 && this.random() < this.config.flyChance * RUN_FLY_RATE * dt) {
      this.startFly(now, world)
      return true
    }
    if (this.config.flipChance > 0 && this.random() < this.config.flipChance * RUN_FLIP_RATE * dt) {
      this.startFlip(now, world)
      return true
    }
    return false
  }

  /** Gờ cửa sổ gần nhất ở phía trên trong tầm nhảy, hoặc null. Trả về điểm đáp (toạ độ chân). */
  private findClimbTarget(world: World): Point | null {
    let best: { point: Point; score: number } | null = null
    for (const s of world.surfaces ?? []) {
      if (s.id === this.support?.id) continue
      const rise = this._foot.y - s.y
      if (rise < MIN_CLIMB_RISE || rise > this.config.jumpMaxRise) continue
      const margin = Math.min(LEDGE_MARGIN, (s.x2 - s.x1) / 2)
      const x = Math.min(s.x2 - margin, Math.max(s.x1 + margin, this._foot.x))
      const reach = Math.abs(x - this._foot.x)
      if (reach > this.config.jumpMaxReach) continue
      const score = reach + rise * 0.5 // ưu tiên gờ gần và thấp
      if (!best || score < best.score) best = { point: { x, y: s.y }, score }
    }
    return best?.point ?? null
  }

  /**
   * Nhảy parabol tới `target`: bay lên quá gờ JUMP_OVERSHOOT rồi rơi xuống đúng gờ.
   * Vận tốc đứng và thời gian bay suy ra từ cùng gia tốc trọng trường với lúc rơi,
   * vận tốc ngang = quãng đường / thời gian bay.
   */
  private startJump(now: number, target: Point): void {
    const g = this.config.gravity
    // Bay lên cao hơn đích JUMP_OVERSHOOT (đích thấp hơn chân thì vẫn nảy lên một chút) rồi rơi xuống đích.
    const rise = Math.max(JUMP_OVERSHOOT, this._foot.y - target.y + JUMP_OVERSHOOT)
    const drop = rise - (this._foot.y - target.y)
    const vy = -Math.sqrt(2 * g * rise)
    const flightTime = -vy / g + Math.sqrt((2 * drop) / g)
    this.velX = (target.x - this._foot.x) / flightTime
    this.fallSpeed = vy
    this.support = null
    if (Math.abs(target.x - this._foot.x) > 2) this.setFacing(target.x > this._foot.x ? 1 : -1)
    this.enter('jump', now)
  }

  private allSurfaces(world: World): Surface[] {
    return [
      ...(world.surfaces ?? []),
      { id: FLOOR_ID, x1: this.floorRange(world)[0], x2: this.floorRange(world)[1], y: world.floorY, originX: world.minX }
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
  /** Khoảng x của sàn: nối dài sang màn hình kề đi thẳng qua được (nhân vật đứng vắt qua mép nối hai màn hình). */
  private floorRange(world: World): [number, number] {
    const { left, right } = world.exits ?? {}
    return [
      left?.walk ? Math.min(world.minX, left.x) : world.minX,
      right?.walk ? Math.max(world.maxX, right.x) : world.maxX
    ]
  }

  /** Khoảng x được phép nói chung, kể cả lúc đang nhảy sang màn hình kề. */
  private xRange(world: World): [number, number] {
    const { left, right } = world.exits ?? {}
    return [left ? Math.min(world.minX, left.x) : world.minX, right ? Math.max(world.maxX, right.x) : world.maxX]
  }

  private walkBounds(world: World): [number, number] {
    if (!this.onLedge()) return this.floorRange(world)
    const s = this.surfaceAt(world, this._foot.x, this._foot.y)
    if (!s) return [world.minX, world.maxX]
    return [Math.max(world.minX, s.x1), Math.min(world.maxX, s.x2)]
  }

  private decideNext(now: number, world: World): void {
    if (this.config.running && !this.held && this.config.wanderEnabled) {
      this.decideRun(now, world)
      return
    }
    // Có gờ cửa sổ trong tầm: đôi khi nhảy lên thay vì đi dạo. Chỉ gọi random() khi thực sự có gờ để nhảy.
    // Động tác biểu diễn: chỉ gọi random() khi tính năng đang bật.
    if (!this.held && this.config.wanderEnabled) {
      if (this.config.flyChance > 0 && this.random() < this.config.flyChance) {
        this.startFly(now, world)
        return
      }
      if (this.config.flipChance > 0 && this.random() < this.config.flipChance) {
        this.startFlip(now, world)
        return
      }
    }
    if (!this.held && this.config.wanderEnabled && this.config.climbChance > 0) {
      const target = this.findClimbTarget(world)
      if (target && this.random() < this.config.climbChance) {
        this.startJump(now, target)
        return
      }
    }
    if (this.held || !this.config.wanderEnabled || this.random() >= this.config.walkChance) {
      this.stateUntil = now + this.randomIdleMs()
      return
    }
    const [lo, hi] = this.walkBounds(world)
    // Có lối sang màn hình kề: hướng đó luôn đủ chỗ để đi (tới mép thì đi tiếp hoặc nhảy sang).
    const beyond = (exit: WorldExit | undefined): number => (exit && !this.onLedge() ? this.config.walkMaxDistance : 0)
    const roomLeft = this._foot.x - lo + beyond(world.exits?.left)
    const roomRight = hi - this._foot.x + beyond(world.exits?.right)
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

  /**
   * Chạy liên tục: giữ hướng đang chạy, hết chỗ thì quay đầu. Có lối sang màn hình khác (kể cả lối xuyên mép
   * ngoài cùng) thì hướng đó luôn còn chỗ nên nhân vật chạy vòng qua các màn hình.
   */
  private decideRun(now: number, world: World): void {
    const [lo, hi] = this.walkBounds(world)
    const beyond = (exit: WorldExit | undefined): number => (exit && !this.onLedge() ? this.config.walkMaxDistance : 0)
    const roomLeft = this._foot.x - lo + beyond(world.exits?.left)
    const roomRight = hi - this._foot.x + beyond(world.exits?.right)
    const ahead = this._facing === 1 ? roomRight : roomLeft
    const behind = this._facing === 1 ? roomLeft : roomRight
    const direction: Facing = ahead >= 1 ? this._facing : behind >= 1 ? (-this._facing as Facing) : this._facing
    const room = direction === this._facing ? ahead : behind
    if (room < 1) {
      this.stateUntil = now + RUN_PAUSE_MS // không có chỗ nào để chạy (nhân vật rộng bằng màn hình)
      return
    }
    this.walkRemaining = room
    this.setFacing(direction)
    this.enter('walk', now)
  }

  private enterIdle(now: number): void {
    this.enter('idle', now)
    this.stateUntil = now + (this.config.running && this.config.wanderEnabled ? RUN_PAUSE_MS : this.randomIdleMs())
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
