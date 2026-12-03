// Xem trước nhân vật trong Settings: ảnh tĩnh, GIF (tự chạy) hoặc sprite sheet (chạy bằng JS như cửa sổ nhân vật).
import { useEffect, useState } from 'react'
import { characterAssetUrl } from '../../../shared/constants'
import { sheetBackgroundPosition, sheetBackgroundSize } from '../../../shared/sprite'
import type { CharacterProfile } from '../../../shared/types'

interface Props {
  character: Pick<CharacterProfile, 'id' | 'imageFile' | 'flipped' | 'sheet'>
  width: number
  height: number
  label?: string
  /** false = chỉ hiện khung đầu (vd. ảnh thu nhỏ trong danh sách). */
  animate?: boolean
}

export function SpritePreview({ character, width, height, label, animate = true }: Props): React.JSX.Element {
  const { sheet } = character
  const [frame, setFrame] = useState(0)

  useEffect(() => {
    setFrame(0)
    if (!animate || !sheet || sheet.frameCount < 2) return
    const id = window.setInterval(() => setFrame((f) => (f + 1) % sheet.frameCount), 1000 / sheet.fps)
    return () => window.clearInterval(id)
  }, [sheet, animate])

  return (
    <div
      role="img"
      aria-label={label}
      style={{
        width,
        height,
        backgroundImage: `url("${characterAssetUrl(character.id, character.imageFile)}")`,
        backgroundRepeat: 'no-repeat',
        backgroundSize: sheetBackgroundSize(sheet),
        backgroundPosition: sheetBackgroundPosition(sheet, frame),
        transform: character.flipped ? 'scaleX(-1)' : undefined
      }}
    />
  )
}
