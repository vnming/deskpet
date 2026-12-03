import { useId, type ReactNode } from 'react'
import styles from './Card.module.css'
import { cx } from './cx'

interface CardProps {
  title?: ReactNode
  description?: ReactNode
  /** Icon tròn bên trái tiêu đề. */
  icon?: ReactNode
  /** Nút/nhãn ở góc phải tiêu đề. */
  actions?: ReactNode
  /** Nền nhấn nhẹ bằng màu chủ đạo (dùng cho thẻ đang bật/được chọn). */
  tone?: 'default' | 'primary'
  className?: string
  children?: ReactNode
}

export function Card({ title, description, icon, actions, tone = 'default', className, children }: CardProps): React.JSX.Element {
  const titleId = useId()
  return (
    <section className={cx(styles.card, tone === 'primary' && styles.primary, className)} aria-labelledby={title ? titleId : undefined}>
      {(title || actions) && (
        <header className={styles.header}>
          {icon && (
            <span className={styles.icon} aria-hidden="true">
              {icon}
            </span>
          )}
          <div className={styles.heading}>
            {title && (
              <h3 id={titleId} className={styles.title}>
                {title}
              </h3>
            )}
            {description && <p className={styles.description}>{description}</p>}
          </div>
          {actions && <div className={styles.actions}>{actions}</div>}
        </header>
      )}
      {children}
    </section>
  )
}
