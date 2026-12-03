// Giải thích vì sao nhân vật đứng được (hoặc không) trên cửa sổ khác, cập nhật mỗi 2 giây.
import { CircleCheck, Info } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { LedgeStatus } from '../../../shared/types'
import { cx } from './ui'
import styles from './LedgeStatusHint.module.css'

export function LedgeStatusHint({ enabled }: { enabled: boolean }): React.JSX.Element | null {
  const [status, setStatus] = useState<LedgeStatus | null>(null)

  useEffect(() => {
    if (!enabled) return
    let alive = true
    const load = (): void => {
      void window.settingsApi.getLedgeStatus().then((s) => {
        if (alive) setStatus(s)
      })
    }
    load()
    const id = window.setInterval(load, 2000)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [enabled])

  if (!enabled || !status || !status.enabled) return null

  const { windowCount, usableCount, maximizedCount, neededHeadroom } = status
  let text: string
  if (neededHeadroom === null) {
    text = 'Chưa có nhân vật nào đang hiện.'
  } else if (usableCount > 0) {
    text = `Đang có ${usableCount} cửa sổ nhân vật đứng được. Kéo nhân vật thả lên mép trên của cửa sổ đó.`
  } else if (windowCount === 0) {
    text = 'Không thấy cửa sổ nào trên màn hình này (cửa sổ ở màn hình/desktop ảo khác không tính).'
  } else {
    const reason =
      maximizedCount > 0
        ? `${maximizedCount}/${windowCount} cửa sổ đang phóng to nên mép trên sát đỉnh màn hình.`
        : 'Các cửa sổ đều sát đỉnh màn hình.'
    text =
      `${reason} Nhân vật cần khoảng ${neededHeadroom} px trống phía trên mép cửa sổ: ` +
      'hãy thu nhỏ cửa sổ (bỏ phóng to) rồi kéo xuống thấp hơn, hoặc giảm cỡ nhân vật.'
  }

  const Icon = usableCount > 0 ? CircleCheck : Info
  return (
    <p className={cx(styles.hint, usableCount > 0 ? styles.ok : styles.info)} role="status">
      <Icon size={18} aria-hidden="true" className={styles.icon} />
      <span>{text}</span>
    </p>
  )
}
