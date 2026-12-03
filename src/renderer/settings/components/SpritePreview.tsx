// Xem trước nhân vật trong Settings: ảnh tĩnh, GIF (tự chạy) hoặc sprite sheet (chạy bằng JS như cửa sổ nhân vật).
import { useEffect, useState } from 'react'
import { characterAssetUrl } from '../../../shared/constants'
import { sheetBackgroundPosition, sheetBackgroundSize } from '../../../shared/sprite'
import type { Anchor, CharacterProfile } from '../../../shared/types'
import styles from './SpritePreview.module.css'

interface Props {
  character: Pick<CharacterProfile, 'id' | 'imageFile' | 'flipped' | 'sheet'>
  width: number
  height: number
  label?: string
  /** false = chỉ hiện khung đầu (vd. ảnh thu nhỏ trong danh sách). */
  animate?: boolean
  /** Vẽ chấm đánh dấu điểm neo (toạ độ chuẩn hoá trên ảnh gốc). */
  anchor?: Anchor
}

export function SpritePreview({ character, width, height, label, animate = true, anchor }: Props): React.JSX.Element {
  const { sheet } = character
  const [frame, setFrame] = useState(0)

  useEffect(() => {
    setFrame(0)
    if (!animate || !sheet || sheet.frameCount < 2) return
    const id = window.setInterval(() => setFrame((f) => (f + 1) % sheet.frameCount), 1000 / sheet.fps)
    return () => window.clearInterval(id)
  }, [sheet, animate])

  return (
    <div className={styles.box} style={{ width, height }}>
      <div
        role="img"
        aria-label={label}
        className={styles.image}
        style={{
          backgroundImage: `url("${characterAssetUrl(character.id, character.imageFile)}")`,
          backgroundSize: sheetBackgroundSize(sheet),
          backgroundPosition: sheetBackgroundPosition(sheet, frame),
          transform: character.flipped ? 'scaleX(-1)' : undefined
        }}
      />
      {anchor && (
        <span
          aria-hidden="true"
          className={styles.marker}
          style={{
            left: `${(character.flipped ? 1 - anchor.x : anchor.x) * 100}%`,
            top: `${anchor.y * 100}%`
          }}
        />
      )}
    </div>
  )
}
