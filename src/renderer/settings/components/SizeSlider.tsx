// Thanh trượt kích thước 10–300%.
// Kéo: gửi preview cho cửa sổ nhân vật (tối đa 1 lần/frame), không ghi file.
// Dừng kéo 400ms: lưu giá trị vào cấu hình.
import { useEffect, useRef, useState } from 'react'
import { SCALE_MAX, SCALE_MIN } from '../../../shared/constants'
import { frameSize } from '../../../shared/sprite'
import type { CharacterProfile } from '../../../shared/types'

const COMMIT_DELAY_MS = 400

interface Props {
  character: CharacterProfile
  onCommit(scale: number): void
}

export function SizeSlider({ character, onCommit }: Props): React.JSX.Element {
  const savedPercent = Math.round(character.scale * 100)
  const [percent, setPercent] = useState(savedPercent)
  const editing = useRef(false)
  const frame = useRef<number | null>(null)
  const commitTimer = useRef<number | null>(null)
  const pendingPreview = useRef(savedPercent)

  // Đồng bộ khi giá trị đã lưu đổi từ nơi khác (và người dùng không đang kéo).
  useEffect(() => {
    if (!editing.current) setPercent(savedPercent)
  }, [savedPercent])

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current)
      if (commitTimer.current !== null) window.clearTimeout(commitTimer.current)
    },
    []
  )

  function change(next: number): void {
    editing.current = true
    setPercent(next)

    pendingPreview.current = next
    if (frame.current === null) {
      frame.current = requestAnimationFrame(() => {
        frame.current = null
        window.settingsApi.previewScale(character.id, pendingPreview.current / 100)
      })
    }

    if (commitTimer.current !== null) window.clearTimeout(commitTimer.current)
    commitTimer.current = window.setTimeout(() => {
      commitTimer.current = null
      editing.current = false
      onCommit(next / 100)
    }, COMMIT_DELAY_MS)
  }

  const frameDims = frameSize(character)
  const width = Math.max(1, Math.round((frameDims.width * percent) / 100))
  const height = Math.max(1, Math.round((frameDims.height * percent) / 100))
  const min = Math.round(SCALE_MIN * 100)
  const max = Math.round(SCALE_MAX * 100)

  return (
    <div className="field">
      <div className="field-label">
        <label htmlFor="size-slider">Kích thước</label>
        <output htmlFor="size-slider" className="value">
          {percent}% <span className="muted">· {width}×{height} px</span>
        </output>
      </div>
      <div className="slider-row">
        <input
          id="size-slider"
          type="range"
          min={min}
          max={max}
          step={1}
          value={percent}
          onChange={(e) => change(Number(e.currentTarget.value))}
        />
        <div className="preset-group" role="group" aria-label="Cỡ nhanh">
          {[50, 100, 200].map((p) => (
            <button
              key={p}
              type="button"
              className={`button small ghost${percent === p ? ' pressed' : ''}`}
              onClick={() => change(p)}
            >
              {p}%
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
