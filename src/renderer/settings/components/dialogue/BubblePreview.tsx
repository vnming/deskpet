import type { CSSProperties } from 'react'
import { ChibiFace } from '../ui'
import styles from './BubblePreview.module.css'

interface BubblePreviewProps {
  text: string
  fontFamily: string
  fontSize: number
  textColor: string
  backgroundColor: string
}

/** Xem trước bong bóng thoại trên nền caro mờ; hình dạng bám sát bong bóng thật ở cửa sổ nhân vật. */
export function BubblePreview({ text, fontFamily, fontSize, textColor, backgroundColor }: BubblePreviewProps): React.JSX.Element {
  // Font, cỡ chữ và màu là dữ liệu người dùng chọn cho bong bóng thật, nên đặt inline.
  const bubbleStyle = {
    fontFamily: `"${fontFamily}", "Segoe UI", sans-serif`,
    fontSize,
    '--bubble-fg': textColor,
    '--bubble-bg': backgroundColor
  } as CSSProperties

  return (
    <div className={styles.stage} role="img" aria-label={`Xem trước bong bóng: ${text}`}>
      <div className={styles.bubble} style={bubbleStyle}>
        {text}
      </div>
      <ChibiFace size={56} className={styles.face} />
    </div>
  )
}
