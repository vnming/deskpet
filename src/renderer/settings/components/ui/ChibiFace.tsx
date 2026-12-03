import styles from './ChibiFace.module.css'
import { cx } from './cx'

interface ChibiFaceProps {
  size?: number
  /** 'happy' mắt cười ^ ^, 'sleepy' mắt nhắm (dùng cho trạng thái rỗng). */
  mood?: 'happy' | 'sleepy'
  className?: string
}

/** Mặt thú chibi vẽ bằng SVG, tô bằng token nên tự đổi theo theme. Chỉ để trang trí. */
export function ChibiFace({ size = 96, mood = 'happy', className }: ChibiFaceProps): React.JSX.Element {
  return (
    <svg className={cx(styles.face, className)} width={size} height={size} viewBox="0 0 96 96" aria-hidden="true" focusable="false">
      <path className={styles.ear} d="M16 40 L20 10 L46 24 Z" />
      <path className={styles.ear} d="M80 40 L76 10 L50 24 Z" />
      <path className={styles.earInner} d="M22 32 L24 19 L36 25 Z" />
      <path className={styles.earInner} d="M74 32 L72 19 L60 25 Z" />
      <ellipse className={styles.head} cx="48" cy="56" rx="38" ry="32" />
      {mood === 'happy' ? (
        <>
          <path className={styles.eye} d="M27 54 Q33 46 39 54" />
          <path className={styles.eye} d="M57 54 Q63 46 69 54" />
        </>
      ) : (
        <>
          <path className={styles.eye} d="M27 52 Q33 58 39 52" />
          <path className={styles.eye} d="M57 52 Q63 58 69 52" />
        </>
      )}
      <ellipse className={styles.blush} cx="24" cy="64" rx="7" ry="4.5" />
      <ellipse className={styles.blush} cx="72" cy="64" rx="7" ry="4.5" />
      <path className={styles.mouth} d="M42 63 Q45 68 48 63 Q51 68 54 63" />
    </svg>
  )
}
