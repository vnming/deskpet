// Bong bóng thoại: đo kích thước, hiệu ứng gõ chữ, nút bấm (nhắc việc), tự đóng.
// Bố cục (vị trí, mũi nhọn) do main tính (xem placeBubble trong src/main/petLayout.ts).
import { SNOOZE_MINUTES } from '../../shared/constants'
import { graphemes } from '../../shared/speech'
import type { BubbleAction, BubbleCloseReason, BubbleStyle, PetLayout, SpeechRequest } from '../../shared/types'

/** Chiều rộng tối đa của bong bóng, tính theo cỡ chữ (khoảng 18 chữ cái mỗi dòng ở cỡ 14). */
const MAX_WIDTH_EM = 17

const ACTION_LABELS: Record<BubbleAction, string> = {
  done: 'Xong',
  snooze: `Hoãn ${SNOOZE_MINUTES} phút`
}

export interface BubbleCallbacks {
  /** Đã đo xong: báo main để nới cửa sổ. */
  ready(id: number, width: number, height: number): void
  closed(id: number, reason: BubbleCloseReason): void
  playSound(): void
}

export class SpeechBubble {
  readonly el: HTMLDivElement
  private readonly typed: HTMLSpanElement
  private readonly rest: HTMLSpanElement
  private readonly actions: HTMLDivElement
  private current: SpeechRequest | null = null
  private parts: string[] = []
  private shown = 0
  private typingTimer: number | null = null
  private closeTimer: number | null = null
  private style: BubbleStyle | null = null

  constructor(private readonly callbacks: BubbleCallbacks) {
    this.el = document.createElement('div')
    this.el.id = 'bubble'
    this.el.setAttribute('role', 'status')
    this.el.setAttribute('aria-live', 'polite')
    const text = document.createElement('p')
    text.className = 'bubble-text'
    this.typed = document.createElement('span')
    this.rest = document.createElement('span')
    this.rest.className = 'bubble-rest'
    text.append(this.typed, this.rest)
    this.actions = document.createElement('div')
    this.actions.className = 'bubble-actions'
    this.el.append(text, this.actions)

    this.el.addEventListener('click', (e) => {
      const button = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]')
      if (button) this.close(button.dataset.action as BubbleAction)
      // Click vào bong bóng thường: đóng; bong bóng nhắc việc chỉ đóng bằng nút.
      else if (this.current && !this.current.sticky) this.close('dismiss')
    })
  }

  get visible(): boolean {
    return this.current !== null && this.el.classList.contains('shown')
  }

  get activeId(): number | null {
    return this.current?.id ?? null
  }

  applyStyle(style: BubbleStyle): void {
    this.style = style
    const s = this.el.style
    s.setProperty('--b-font', `"${style.fontFamily}", "Segoe UI", system-ui, sans-serif`)
    s.setProperty('--b-size', `${style.fontSize}px`)
    s.setProperty('--b-fg', style.textColor)
    s.setProperty('--b-bg', style.backgroundColor)
    s.setProperty('--b-max', `${MAX_WIDTH_EM}em`)
  }

  /** Bắt đầu một câu mới: dựng nội dung đầy đủ (ẩn) để đo, rồi báo kích thước cho main. */
  start(request: SpeechRequest): void {
    this.stopTimers()
    this.current = request
    this.parts = graphemes(request.text)
    this.shown = 0
    this.renderText()

    this.actions.replaceChildren(
      ...request.actions.map((action) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.dataset.action = action
        button.textContent = ACTION_LABELS[action]
        if (action === 'done') button.className = 'primary'
        return button
      })
    )
    this.actions.hidden = request.actions.length === 0

    // Đo ở trạng thái đầy đủ chữ (phần chưa gõ vẫn chiếm chỗ nhưng trong suốt) để kích thước cố định suốt lúc gõ.
    this.el.classList.remove('shown')
    this.el.classList.add('measuring')
    this.el.style.width = ''
    this.el.style.height = ''
    const rect = this.el.getBoundingClientRect()
    const width = Math.ceil(rect.width)
    const height = Math.ceil(rect.height)
    this.el.style.width = `${width}px`
    this.el.style.height = `${height}px`
    this.el.classList.remove('measuring')
    this.callbacks.ready(request.id, width, height)
  }

  /** Main đã nới cửa sổ: hiện bong bóng đúng vị trí và bắt đầu gõ chữ. */
  applyLayout(layout: PetLayout): void {
    const bubble = layout.bubble
    if (!bubble || !this.current || bubble.id !== this.current.id) {
      if (!bubble && this.current && this.el.classList.contains('shown')) this.hide()
      return
    }
    this.el.style.setProperty('--bx', `${bubble.offsetX}px`)
    this.el.style.setProperty('--tail-x', `${bubble.tailX}px`)
    this.el.dataset.placement = bubble.placement
    if (this.el.classList.contains('shown')) return // chỉ là dịch vị trí (vd. đang bị kéo)

    this.el.classList.add('shown')
    if (this.current.sound) this.callbacks.playSound()
    this.typeNext()
  }

  close(reason: BubbleCloseReason): void {
    const request = this.current
    if (!request) return
    this.hide()
    this.callbacks.closed(request.id, reason)
  }

  private hide(): void {
    this.stopTimers()
    this.current = null
    this.el.classList.remove('shown')
  }

  private typeNext = (): void => {
    const request = this.current
    if (!request || !this.style) return
    const speed = this.style.typingSpeed
    this.shown = speed <= 0 ? this.parts.length : this.shown + 1
    this.renderText()
    if (this.shown < this.parts.length) {
      this.typingTimer = window.setTimeout(this.typeNext, 1000 / speed)
      return
    }
    this.typingTimer = null
    if (!request.sticky) {
      this.closeTimer = window.setTimeout(() => this.close('timeout'), this.style.durationSeconds * 1000)
    }
  }

  private renderText(): void {
    this.typed.textContent = this.parts.slice(0, this.shown).join('')
    this.rest.textContent = this.parts.slice(this.shown).join('')
  }

  private stopTimers(): void {
    if (this.typingTimer !== null) window.clearTimeout(this.typingTimer)
    if (this.closeTimer !== null) window.clearTimeout(this.closeTimer)
    this.typingTimer = null
    this.closeTimer = null
  }
}

