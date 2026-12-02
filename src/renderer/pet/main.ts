// Renderer của cửa sổ nhân vật (vanilla TS cho nhẹ).
// Phase 0/1: hiển thị ảnh, lật ảnh, click xuyên vùng trong suốt, phản ứng khi click.
import type { PetViewModel } from '../../shared/types'
import { buildAlphaMask, hitTest, type AlphaMask } from './alphaMask'
import './pet.css'

const api = window.petApi
const pet = document.getElementById('pet') as HTMLDivElement
const sprite = document.createElement('img')
sprite.id = 'sprite'
sprite.alt = ''
sprite.draggable = false

let mask: AlphaMask | null = null
let flipped = false
let currentUrl = ''
/** Trạng thái hiện tại của setIgnoreMouseEvents (mặc định main đặt là true). */
let ignoringMouse = true

async function applyView(view: PetViewModel): Promise<void> {
  flipped = view.flipped
  pet.classList.toggle('flipped', flipped)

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
  if (!sprite.isConnected) pet.append(sprite)
  if (currentUrl === view.imageUrl) mask = buildAlphaMask(sprite)
}

/** Chuột có đang nằm trên pixel đặc của nhân vật không. */
function isOverCharacter(clientX: number, clientY: number): boolean {
  const u = clientX / window.innerWidth
  const v = clientY / window.innerHeight
  if (!mask) return u >= 0 && u < 1 && v >= 0 && v < 1 // chưa có mặt nạ: dùng hình chữ nhật
  return hitTest(mask, u, v, flipped)
}

function setInteractive(interactive: boolean): void {
  const ignore = !interactive
  if (ignore === ignoringMouse) return // chỉ gửi IPC khi trạng thái đổi
  ignoringMouse = ignore
  api.setIgnoreMouse(ignore)
  document.body.style.cursor = interactive ? 'pointer' : ''
}

// Khi đang ignore, Electron vẫn chuyển tiếp mousemove (forward: true) nên ta biết chuột ở đâu.
window.addEventListener('mousemove', (e) => setInteractive(isOverCharacter(e.clientX, e.clientY)))
document.documentElement.addEventListener('mouseleave', () => setInteractive(false))

window.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || !isOverCharacter(e.clientX, e.clientY)) return
  // Khởi động lại animation kể cả khi đang chạy dở.
  pet.classList.remove('squash')
  void pet.offsetWidth
  pet.classList.add('squash')
})
pet.addEventListener('animationend', () => pet.classList.remove('squash'))

api.onViewChanged((view) => void applyView(view))
void api.getView().then((view) => {
  if (view) void applyView(view)
})
