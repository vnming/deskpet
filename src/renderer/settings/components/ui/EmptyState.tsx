import type { ReactNode } from 'react'
import { ChibiFace } from './ChibiFace'
import styles from './EmptyState.module.css'
import { cx } from './cx'

interface EmptyStateProps {
  title: string
  description?: ReactNode
  /** Nút gợi ý hành động tiếp theo. */
  action?: ReactNode
  /** Thay minh hoạ mặc định (mặt chibi). */
  illustration?: ReactNode
  className?: string
}

export function EmptyState({ title, description, action, illustration, className }: EmptyStateProps): React.JSX.Element {
  return (
    <div className={cx(styles.empty, className)}>
      {illustration ?? <ChibiFace mood="sleepy" size={88} />}
      <h3 className={styles.title}>{title}</h3>
      {description && <p className={styles.description}>{description}</p>}
      {action}
    </div>
  )
}
