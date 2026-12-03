import type { ReactNode } from 'react'
import styles from './Page.module.css'
import { cx } from '../ui'

interface PageProps {
  title: string
  description?: ReactNode
  /** Nút ở góc phải tiêu đề trang. */
  actions?: ReactNode
  /** Trang chiếm đúng chiều cao vùng nội dung (tự cuộn bên trong thay vì cuộn cả trang). */
  fill?: boolean
  className?: string
  children: ReactNode
}

/** Khung chung của mỗi trang Settings: tiêu đề + nội dung xếp dọc, thoáng. */
export function Page({ title, description, actions, fill, className, children }: PageProps): React.JSX.Element {
  return (
    <div className={cx(styles.page, fill && styles.fill, className)}>
      <header className={styles.header}>
        <div className={styles.heading}>
          <h2 className={styles.title}>{title}</h2>
          {description && <p className={styles.description}>{description}</p>}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </header>
      {children}
    </div>
  )
}
