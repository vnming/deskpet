import type { ReactNode } from 'react'
import styles from './Tag.module.css'
import { cx } from './cx'

export type TagTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info'

interface TagProps {
  tone?: TagTone
  icon?: ReactNode
  className?: string
  children: ReactNode
}

export function Tag({ tone = 'neutral', icon, className, children }: TagProps): React.JSX.Element {
  return (
    <span className={cx(styles.tag, styles[tone], className)}>
      {icon}
      {children}
    </span>
  )
}
