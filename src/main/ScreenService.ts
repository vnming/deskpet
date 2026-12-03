// ScreenService: bọc module `screen` của Electron.
// Phase 0/1: workArea, tìm màn hình chứa một điểm, lắng nghe thay đổi màn hình.
// Phase 4 sẽ bổ sung vị trí taskbar, taskbar tự ẩn, scaleFactor.
import { screen } from 'electron'
import type { Point } from '../shared/types'
import { rectContains, type Rect } from './petLayout'

export type DisplayChangeListener = () => void

export class ScreenService {
  private readonly listeners = new Set<DisplayChangeListener>()
  private started = false

  start(): void {
    if (this.started) return
    this.started = true
    const emit = (): void => {
      for (const listener of this.listeners) listener()
    }
    screen.on('display-added', emit)
    screen.on('display-removed', emit)
    screen.on('display-metrics-changed', emit)
  }

  getPrimaryWorkArea(): Rect {
    return screen.getPrimaryDisplay().workArea
  }

  /** workArea của màn hình gần điểm nhất (điểm có thể nằm ngoài mọi màn hình). */
  getWorkAreaNear(point: Point): Rect {
    return screen.getDisplayNearestPoint(roundPoint(point)).workArea
  }

  /** Vùng làm việc của mọi màn hình đang kết nối (DIP). */
  getAllWorkAreas(): Rect[] {
    return screen.getAllDisplays().map((d) => d.workArea)
  }

  /** true nếu điểm nằm trong vùng làm việc của một màn hình nào đó. */
  isPointVisible(point: Point): boolean {
    return screen.getAllDisplays().some((d) => rectContains(d.workArea, point))
  }

  /** Id màn hình gần điểm nhất (DIP). */
  displayIdAt(point: Point): number {
    return screen.getDisplayNearestPoint(roundPoint(point)).id
  }

  /** Id màn hình chứa tâm của một hình chữ nhật toạ độ vật lý (pixel thật, như Win32 trả về). */
  displayIdForPhysicalRect(rect: Rect): number {
    const center = screen.screenToDipPoint({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 })
    return screen.getDisplayNearestPoint(roundPoint(center)).id
  }

  /** Mép trên của hình chữ nhật (DIP) có nằm sát đỉnh vùng làm việc của màn hình chứa nó không (cửa sổ phóng to). */
  isNearWorkAreaTop(rect: Rect, tolerance = 12): boolean {
    const area = this.getWorkAreaNear({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 })
    return rect.y <= area.y + tolerance
  }

  /** Đổi hình chữ nhật vật lý (Win32) sang DIP theo màn hình chứa nó. */
  physicalToDipRect(rect: Rect): Rect {
    return screen.screenToDipRect(null, rect)
  }

  /** Vị trí con trỏ chuột (DIP). */
  getCursorPoint(): Point {
    return screen.getCursorScreenPoint()
  }

  onChange(listener: DisplayChangeListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
}

function roundPoint(point: Point): Point {
  return { x: Math.round(point.x), y: Math.round(point.y) }
}
