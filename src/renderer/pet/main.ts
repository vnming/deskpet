// Renderer của cửa sổ nhân vật (vanilla TS cho nhẹ).
// Nhiệm vụ: hiển thị ảnh, hiệu ứng theo trạng thái, hit-test alpha, chuyển thao tác chuột lên main.
// Vị trí cửa sổ và máy trạng thái do main quản lý (xem src/main/PetWindow.ts).
import type { PetEffect } from '../../shared/ipc'
import type { PetViewModel, PetVisualState } from '../../shared/types'
import { buildAlphaMask, hitTest, type AlphaMask } from './alphaMask'
import './pet.css'

/** Kéo quá ngưỡng này (px) mới tính là kéo thả, nhỏ hơn là click. */
const DRAG_THRESHOLD = 4

const api = window.petApi
const pet = document.getElementById('pet') as HTMLDivElement
const sprite = document.createElement('img')
sprite.id = 'sprite'
sprite.alt = ''
sprite.draggable = false

const zzz = document.createElement('div')
zzz.id = 'zzz'
zzz.setAttribute('aria-hidden', 'true')
zzz.innerHTML = '<span>z</span><span>z</span><span>z</span>'

let mask: AlphaMask | null = null
let flipped = false
let currentUrl = ''
let state: PetVisualState = 'idle'
/** Trạng thái hiện tại của setIgnoreMouseEvents (mặc định main đặt là true). */
let ignoringMouse = true
/** Đang nhấn chuột trái trên nhân vật. */
let press: { x: number; y: number; pointerId: number } | null = null
let dragging = false

// ---------- hiển thị ----------

async function applyView(view: PetViewModel): Promise<void> {
  flipped = view.flipped
  pet.classList.toggle('flipped', flipped)
  setState(view.state)

  if (view.imageUrl === currentUrl) return
  currentUrl = view.imageUrl
  mask = null
  sprite.crossOrigin = 'anonymous'
  sprite.src = view.imageUrl
  try {
    await sprite.decode()
  } catch (err) {
    console.error('[pet] Không tải được ảnh', view.imageUrl, err)
    return
  }
  if (!sprite.isConnected) pet.append(sprite, zzz)
  if (currentUrl === view.imageUrl) mask = buildAlphaMask(sprite)
}

function setState(next: PetVisualState): void {
  if (next === state && pet.classList.contains(`state-${next}`)) return
  pet.classList.remove(`state-${state}`)
  state = next
  pet.classList.add(`state-${next}`)
}

/** Chạy lại một animation một lần (kể cả khi đang chạy dở). */
function playOnce(className: string): void {
  pet.classList.remove('squash', 'hop')
  void pet.offsetWidth
  pet.classList.add(className)
}
pet.addEventListener('animationend', (e) => {
  if (e.animationName === 'squash' || e.animationName === 'hop') pet.classList.remove('squash', 'hop')
})

function applyEffect(effect: PetEffect): void {
  if (effect.type === 'landed') {
    // Rơi đủ mạnh mới co giãn, chạm nhẹ thì thôi.
    if (effect.speed > 250) playOnce('squash')
  } else if (effect.type === 'talk') {
    playOnce('hop')
  }
}

// ---------- chuột ----------

/** Chuột có đang nằm trên pixel đặc của nhân vật không. */
function isOverCharacter(clientX: number, clientY: number): boolean {
  const u = clientX / window.innerWidth
  const v = clientY / window.innerHeight
  if (!mask) return u >= 0 && u < 1 && v >= 0 && v < 1 // chưa có mặt nạ: dùng hình chữ nhật
  return hitTest(mask, u, v, flipped)
}

function setInteractive(interactive: boolean): void {
  const ignore = !interactive
  if (ignore !== ignoringMouse) {
    ignoringMouse = ignore
    api.setIgnoreMouse(ignore) // chỉ gửi IPC khi trạng thái đổi
  }
  document.body.style.cursor = dragging ? 'grabbing' : interactive ? 'grab' : ''
}

// Khi đang ignore, Electron vẫn chuyển tiếp mousemove (forward: true) nên ta biết chuột ở đâu.
window.addEventListener('mousemove', (e) => {
  if (press) return // đang nhấn: giữ cửa sổ nhận chuột
  setInteractive(isOverCharacter(e.clientX, e.clientY))
})
document.documentElement.addEventListener('mouseleave', () => {
  if (!press) setInteractive(false)
})

window.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !isOverCharacter(e.clientX, e.clientY)) return
  press = { x: e.screenX, y: e.screenY, pointerId: e.pointerId }
  // Giữ sự kiện chuột kể cả khi con trỏ vượt ra ngoài cửa sổ trong lúc kéo.
  document.documentElement.setPointerCapture(e.pointerId)
})

window.addEventListener('pointermove', (e) => {
  if (!press || dragging || e.pointerId !== press.pointerId) return
  if (Math.hypot(e.screenX - press.x, e.screenY - press.y) >= DRAG_THRESHOLD) {
    dragging = true
    setInteractive(true)
    api.sendInput({ type: 'dragStart' })
  }
})

function endPress(e: PointerEvent, canceled: boolean): void {
  if (!press || e.pointerId !== press.pointerId) return
  if (dragging) api.sendInput({ type: 'dragEnd' })
  else if (!canceled) api.sendInput({ type: 'click' })
  press = null
  dragging = false
  if (document.documentElement.hasPointerCapture(e.pointerId)) {
    document.documentElement.releasePointerCapture(e.pointerId)
  }
  setInteractive(isOverCharacter(e.clientX, e.clientY))
}
window.addEventListener('pointerup', (e) => endPress(e, false))
window.addEventListener('pointercancel', (e) => endPress(e, true))

window.addEventListener('contextmenu', (e) => {
  e.preventDefault()
  if (!dragging && isOverCharacter(e.clientX, e.clientY)) api.sendInput({ type: 'contextMenu' })
})

// ---------- khởi động ----------

api.onViewChanged((view) => void applyView(view))
api.onEffect(applyEffect)
void api.getView().then((view) => {
  if (view) void applyView(view)
})
