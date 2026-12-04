// Renderer của cửa sổ nhân vật (vanilla TS cho nhẹ).
// Nhiệm vụ: hiển thị ảnh + bong bóng, hiệu ứng theo trạng thái, hit-test, chuyển thao tác chuột lên main.
// Vị trí cửa sổ, máy trạng thái và bố cục bong bóng do main quản lý (xem src/main/PetWindow.ts).
//
// Bố cục: ảnh luôn canh giữa theo chiều ngang và bám đáy (hoặc đỉnh khi bong bóng ở dưới) bằng CSS,
// nên khi main nới/thu cửa sổ để chứa bong bóng, ảnh không bị giật dù lần vẽ và setBounds không đồng bộ.
import type { PetEffect } from '../../shared/ipc'
import type { PetLayout, PetViewModel, PetVisualState, SpriteSheet } from '../../shared/types'
import { sheetFpsFor, sheetFrameTransform } from '../../shared/sprite'
import { buildAlphaMask, hitTest, type AlphaMask } from './alphaMask'
import { SpeechBubble } from './bubble'
import './pet.css'

/** Kéo quá ngưỡng này (px) mới tính là kéo thả, nhỏ hơn là click. */
const DRAG_THRESHOLD = 4

const api = window.petApi
const root = document.documentElement
const pet = document.getElementById('pet') as HTMLDivElement
// Phần hiển thị: khung `overflow: hidden` chứa một <img>.
// Dùng <img> (không dùng background-image): Chromium giữ ảnh đã giải mã thành một lớp riêng nên di chuyển
// cửa sổ không phải vẽ lại ảnh. Sprite sheet đổi khung bằng transform (chỉ compositor), không raster lại.
const sprite = document.createElement('div')
sprite.className = 'sprite'
const source = document.createElement('img')
source.className = 'sprite-img'
source.alt = ''
source.draggable = false
source.crossOrigin = 'anonymous'
sprite.append(source)

let sheet: SpriteSheet | null = null
let sheetKey = ''
let frame = 0
let frameTimer: number | null = null

const zzz = document.createElement('div')
zzz.id = 'zzz'
zzz.setAttribute('aria-hidden', 'true')
zzz.innerHTML = '<span>z</span><span>z</span><span>z</span>'

let mask: AlphaMask | null = null
let flipped = false
let currentUrl = ''
let state: PetVisualState = 'idle'
let volume = 0.7
/** Trạng thái hiện tại của setIgnoreMouseEvents (mặc định main đặt là true). */
let ignoringMouse = true
/** Đang nhấn chuột trái trên nhân vật. */
let press: { x: number; y: number; pointerId: number } | null = null
let dragging = false
/** Kích thước ảnh chờ cửa sổ thu về để bỏ ghim (xem unpinWhenWindowFits). */
let pendingUnpin: { width: number; height: number } | null = null

const chime = new Audio(new URL('../sounds/chime.wav', location.href).href)
chime.preload = 'auto'

const bubble = new SpeechBubble({
  ready: (id, width, height) => api.bubbleReady(id, width, height),
  closed: (id, reason) => {
    api.bubbleClosed(id, reason)
    refreshInteractive()
  },
  playSound: () => {
    chime.volume = volume
    chime.currentTime = 0
    void chime.play().catch(() => undefined)
  }
})
document.body.append(bubble.el)

// ---------- hiển thị ----------

async function applyView(view: PetViewModel): Promise<void> {
  flipped = view.flipped
  volume = view.soundVolume
  pet.classList.toggle('flipped', flipped)
  setState(view.state)
  bubble.applyStyle(view.bubbleStyle)

  const nextSheetKey = JSON.stringify(view.sheet)
  const sheetChanged = nextSheetKey !== sheetKey
  sheetKey = nextSheetKey
  sheet = view.sheet

  if (view.imageUrl !== currentUrl) {
    currentUrl = view.imageUrl
    mask = null
    source.src = view.imageUrl
    try {
      await source.decode()
    } catch (err) {
      console.error('[pet] Không tải được ảnh', view.imageUrl, err)
      return
    }
    if (currentUrl !== view.imageUrl) return // đã đổi ảnh khác trong lúc chờ
    if (!sprite.isConnected) pet.append(sprite, zzz)
  } else if (!sheetChanged) {
    return
  }
  setupSheet()
  mask = buildAlphaMask(source, sheet)
}

// ---------- sprite sheet ----------

function setupSheet(): void {
  stopFrames()
  frame = 0
  if (!sheet) {
    source.style.width = '100%'
    source.style.height = '100%'
    source.style.transform = ''
    return
  }
  source.style.width = `${sheet.columns * 100}%`
  source.style.height = `${sheet.rows * 100}%`
  showFrame(0)
  startFrames()
}

function showFrame(index: number): void {
  if (sheet) source.style.transform = sheetFrameTransform(sheet, index)
}

/** Tốc độ hoạt ảnh đang dùng (để biết khi nào cần đặt lại timer). */
let runningFps = 0

function startFrames(): void {
  // Mỗi khung hình buộc Windows đẩy lại cả cửa sổ trong suốt, nên: ngủ thì đứng hình ở khung đầu,
  // đứng yên thì chạy chậm lại (tối đa 4 khung/giây), chỉ chạy đủ tốc độ khi đi/nói/bị kéo/rơi.
  if (!sheet || state === 'sleep' || sheet.frameCount < 2) return
  const fps = sheetFpsFor(sheet.fps, state)
  if (frameTimer !== null && fps === runningFps) return
  stopFrames()
  runningFps = fps
  const count = sheet.frameCount
  frameTimer = window.setInterval(() => {
    frame = (frame + 1) % count
    showFrame(frame)
  }, 1000 / fps)
}

function stopFrames(): void {
  if (frameTimer !== null) window.clearInterval(frameTimer)
  frameTimer = null
  runningFps = 0
}

/**
 * Ghim kích thước ảnh bằng px khi có bong bóng (cửa sổ lớn hơn ảnh).
 * Khi không có bong bóng, ảnh chiếm 100% cửa sổ, nên đổi cỡ nhân vật luôn khớp với cửa sổ.
 */
function pinSprite(width: number, height: number): void {
  pendingUnpin = null
  root.style.setProperty('--sw', `${width}px`)
  root.style.setProperty('--sh', `${height}px`)
}

function unpinWhenWindowFits(): void {
  if (pendingUnpin && window.innerWidth === pendingUnpin.width && window.innerHeight === pendingUnpin.height) {
    pendingUnpin = null
    root.style.removeProperty('--sw')
    root.style.removeProperty('--sh')
  }
}
window.addEventListener('resize', unpinWhenWindowFits)

function applyLayout(layout: PetLayout): void {
  if (layout.bubble) {
    pinSprite(layout.spriteWidth, layout.spriteHeight)
    document.body.dataset.placement = layout.bubble.placement
  } else {
    // Giữ ghim tới khi cửa sổ thật sự thu về đúng cỡ ảnh, tránh ảnh bị kéo giãn một khung hình.
    pinSprite(layout.spriteWidth, layout.spriteHeight)
    pendingUnpin = { width: layout.spriteWidth, height: layout.spriteHeight }
    delete document.body.dataset.placement
    unpinWhenWindowFits()
  }
  bubble.applyLayout(layout)
  refreshInteractive()
}

function setState(next: PetVisualState): void {
  if (next === state && pet.classList.contains(`state-${next}`)) return
  pet.classList.remove(`state-${state}`)
  state = next
  pet.classList.add(`state-${next}`)
  if (next === 'sleep') {
    stopFrames()
    frame = 0
    showFrame(0)
  } else {
    startFrames()
  }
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

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

/**
 * Lộn một vòng quanh tâm ảnh. Cửa sổ vừa khít ảnh nên khi xoay, ảnh được thu nhỏ đúng mức để các góc
 * không bị cắt: ở góc θ, hình chữ nhật w×h xoay chiếm (w|cosθ| + h|sinθ|) × (w|sinθ| + h|cosθ|).
 */
function playFlip(direction: 1 | -1, durationMs: number): void {
  if (reducedMotion.matches) return
  const w = pet.offsetWidth
  const h = pet.offsetHeight
  if (w === 0 || h === 0) return
  const STEPS = 16
  const keyframes: Keyframe[] = []
  for (let i = 0; i <= STEPS; i++) {
    const deg = (360 * i) / STEPS
    const rad = (deg * Math.PI) / 180
    const c = Math.abs(Math.cos(rad))
    const sn = Math.abs(Math.sin(rad))
    const scale = Math.min(1, w / (w * c + h * sn), h / (w * sn + h * c))
    keyframes.push({ transformOrigin: '50% 50%', transform: `rotate(${direction * deg}deg) scale(${scale.toFixed(3)})` })
  }
  pet.getAnimations().forEach((a) => {
    if (a.id === 'flip') a.cancel()
  })
  const anim = pet.animate(keyframes, { duration: durationMs, easing: 'ease-in-out' })
  anim.id = 'flip'
}

function applyEffect(effect: PetEffect): void {
  if (effect.type === 'landed') {
    // Rơi đủ mạnh mới co giãn, chạm nhẹ thì thôi.
    if (effect.speed > 250) playOnce('squash')
  } else if (effect.type === 'talk') {
    playOnce('hop')
  } else if (effect.type === 'flip') {
    playFlip(effect.direction, effect.durationMs)
  } else if (effect.type === 'resetMouse') {
    ignoringMouse = true
    press = null
    dragging = false
    document.body.style.cursor = ''
  }
}

// ---------- chuột ----------

type Region = 'pet' | 'bubble' | null

let lastPointer: { x: number; y: number } | null = null

/** Chuột đang ở trên bong bóng, trên pixel đặc của nhân vật, hay vùng trong suốt. */
function regionAt(clientX: number, clientY: number): Region {
  if (bubble.visible) {
    const r = bubble.el.getBoundingClientRect()
    if (clientX >= r.left && clientX < r.right && clientY >= r.top && clientY < r.bottom) return 'bubble'
  }
  // offset* bỏ qua transform của animation: dùng khung "gốc" của ảnh.
  const u = (clientX - pet.offsetLeft) / pet.offsetWidth
  const v = (clientY - pet.offsetTop) / pet.offsetHeight
  if (u < 0 || u >= 1 || v < 0 || v >= 1) return null
  if (!mask) return 'pet' // chưa có mặt nạ: dùng hình chữ nhật
  return hitTest(mask, u, v, flipped) ? 'pet' : null
}

function setInteractive(interactive: boolean, region: Region = null): void {
  const ignore = !interactive
  if (ignore !== ignoringMouse) {
    ignoringMouse = ignore
    api.setIgnoreMouse(ignore) // chỉ gửi IPC khi trạng thái đổi
  }
  document.body.style.cursor = dragging ? 'grabbing' : region === 'pet' ? 'grab' : ''
}

/** Bố cục vừa đổi (bong bóng hiện/ẩn): tính lại vùng dưới con trỏ. */
function refreshInteractive(): void {
  if (press || !lastPointer) return
  const region = regionAt(lastPointer.x, lastPointer.y)
  setInteractive(region !== null, region)
}

// Khi đang ignore, Electron vẫn chuyển tiếp mousemove (forward: true) nên ta biết chuột ở đâu.
window.addEventListener('mousemove', (e) => {
  lastPointer = { x: e.clientX, y: e.clientY }
  if (press) return // đang nhấn: giữ cửa sổ nhận chuột
  const region = regionAt(e.clientX, e.clientY)
  setInteractive(region !== null, region)
})
root.addEventListener('mouseleave', () => {
  lastPointer = null
  if (!press) setInteractive(false)
})

window.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || regionAt(e.clientX, e.clientY) !== 'pet') return
  press = { x: e.screenX, y: e.screenY, pointerId: e.pointerId }
  // Giữ sự kiện chuột kể cả khi con trỏ vượt ra ngoài cửa sổ trong lúc kéo.
  root.setPointerCapture(e.pointerId)
})

window.addEventListener('pointermove', (e) => {
  if (!press || dragging || e.pointerId !== press.pointerId) return
  if (Math.hypot(e.screenX - press.x, e.screenY - press.y) >= DRAG_THRESHOLD) {
    dragging = true
    setInteractive(true, 'pet')
    api.sendInput({ type: 'dragStart' })
  }
})

function endPress(e: PointerEvent, canceled: boolean): void {
  if (!press || e.pointerId !== press.pointerId) return
  if (dragging) api.sendInput({ type: 'dragEnd' })
  else if (!canceled) api.sendInput({ type: 'click' })
  press = null
  dragging = false
  if (root.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId)
  const region = regionAt(e.clientX, e.clientY)
  setInteractive(region !== null, region)
}
window.addEventListener('pointerup', (e) => endPress(e, false))
window.addEventListener('pointercancel', (e) => endPress(e, true))

window.addEventListener('contextmenu', (e) => {
  e.preventDefault()
  if (!dragging && regionAt(e.clientX, e.clientY) === 'pet') api.sendInput({ type: 'contextMenu' })
})

// ---------- khởi động ----------

api.onViewChanged((view) => void applyView(view))
api.onEffect(applyEffect)
api.onLayout(applyLayout)
api.onSay((request) => {
  // Nếu chưa có bong bóng: ghim ảnh theo cỡ cửa sổ hiện tại trước khi main nới cửa sổ.
  if (!bubble.visible && !pendingUnpin) pinSprite(window.innerWidth, window.innerHeight)
  bubble.start(request)
})
void api.getView().then((view) => {
  if (view) void applyView(view)
})
