// Thanh trượt kích thước 10–300% kèm ô nhập số và cỡ nhanh.
// Kéo: gửi preview cho cửa sổ nhân vật (tối đa 1 lần/frame), không ghi file.
// Thả chuột / nhập xong: lưu vào cấu hình ngay; dừng kéo 400ms cũng lưu (phòng khi không có sự kiện thả).
import { useEffect, useRef, useState } from 'react'
import { SCALE_MAX, SCALE_MIN } from '../../../shared/constants'
import { frameSize } from '../../../shared/sprite'
import type { CharacterProfile } from '../../../shared/types'
import styles from './SizeSlider.module.css'
import { Button, Slider } from './ui'

const COMMIT_DELAY_MS = 400
const PRESETS = [50, 100, 200] as const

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
  const lastCommitted = useRef(savedPercent)

  // Đồng bộ khi giá trị đã lưu đổi từ nơi khác (và người dùng không đang kéo).
  useEffect(() => {
    lastCommitted.current = savedPercent
    if (!editing.current) setPercent(savedPercent)
  }, [savedPercent])

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current)
      if (commitTimer.current !== null) window.clearTimeout(commitTimer.current)
    },
    []
  )

  function commit(next: number): void {
    if (commitTimer.current !== null) window.clearTimeout(commitTimer.current)
    commitTimer.current = null
    editing.current = false
    if (next === lastCommitted.current) return
    lastCommitted.current = next
    onCommit(next / 100)
  }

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
    commitTimer.current = window.setTimeout(() => commit(next), COMMIT_DELAY_MS)
  }

  const frameDims = frameSize(character)
  const width = Math.max(1, Math.round((frameDims.width * percent) / 100))
  const height = Math.max(1, Math.round((frameDims.height * percent) / 100))

  return (
    <div className={styles.size}>
      <Slider
        label="Kích thước"
        value={percent}
        min={Math.round(SCALE_MIN * 100)}
        max={Math.round(SCALE_MAX * 100)}
        step={1}
        unit="%"
        showNumberInput
        hint={`Hiển thị ${width}×${height} px`}
        onChange={change}
        onCommit={commit}
      />
      <div className={styles.presets} role="group" aria-label="Cỡ nhanh">
        {PRESETS.map((p) => (
          <Button
            key={p}
            size="sm"
            variant="ghost"
            pressed={percent === p}
            onClick={() => {
              change(p)
              commit(p)
            }}
          >
            {p}%
          </Button>
        ))}
      </div>
    </div>
  )
}
