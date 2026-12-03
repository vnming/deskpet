// Theo dõi vị trí các cửa sổ ứng dụng để nhân vật đứng/đi trên mép trên của chúng.
// Tính năng tuỳ chọn (mặc định tắt), cần Win32 qua koffi. Logic tính gờ nằm ở ledges.ts (thuần).
import type { Surface } from './behavior/PetBehavior'
import { computeLedges, type WindowBox } from './ledges'
import type { PhysicalRect, Win32 } from './native/win32'

/** Nhịp kiểm tra: nhanh khi có nhân vật đang đứng trên gờ (để đi theo cửa sổ bị kéo), chậm khi không. */
const FAST_MS = 120
const SLOW_MS = 700

export class LedgeService {
  private timer: NodeJS.Timeout | null = null
  private enabled = false
  private lastKey = ''
  private windows: WindowBox[] = []

  constructor(
    private readonly win32: Win32,
    /** Đổi hình chữ nhật vật lý sang DIP (theo màn hình chứa nó). */
    private readonly toDip: (rect: PhysicalRect) => PhysicalRect,
    private readonly onChange: (ledges: Surface[]) => void,
    /** Có nhân vật nào đang đứng trên gờ không (để chọn nhịp kiểm tra). */
    private readonly anyPetOnLedge: () => boolean
  ) {}

  setEnabled(enabled: boolean): void {
    if (enabled === this.enabled) return
    this.enabled = enabled
    if (enabled) {
      this.poll()
    } else {
      if (this.timer) clearTimeout(this.timer)
      this.timer = null
      this.windows = []
      this.publish([])
    }
  }

  /** Các cửa sổ ứng dụng đang hiện (DIP), theo z-order; rỗng nếu tính năng tắt. */
  get currentWindows(): readonly WindowBox[] {
    return this.enabled ? this.windows : []
  }

  stop(): void {
    this.setEnabled(false)
  }

  private readonly poll = (): void => {
    this.timer = null
    if (!this.enabled) return
    try {
      const boxes: WindowBox[] = this.win32.topLevelWindows().map((w) => ({ id: w.id, ...this.toDip(w.rect) }))
      this.windows = boxes
      this.publish(computeLedges(boxes))
    } catch (err) {
      console.warn('[ledges] Không đọc được danh sách cửa sổ:', err)
    }
    this.timer = setTimeout(this.poll, this.anyPetOnLedge() ? FAST_MS : SLOW_MS)
  }

  private publish(ledges: Surface[]): void {
    const key = JSON.stringify(ledges)
    if (key === this.lastKey) return
    this.lastKey = key
    this.onChange(ledges)
  }
}
