import { useId, type ReactNode } from 'react'
import styles from './Switch.module.css'
import { cx } from './cx'

interface SwitchProps {
  checked: boolean
  onChange(checked: boolean): void
  label: ReactNode
  description?: ReactNode
  disabled?: boolean
  /** Ẩn nhãn khỏi màn hình (vẫn đọc được bằng trình đọc màn hình), dùng cho công tắc nhỏ trong danh sách. */
  labelHidden?: boolean
  className?: string
}

/** Công tắc bật/tắt: <input type=checkbox role=switch> thật nên bàn phím (Space) và trình đọc màn hình hoạt động đúng. */
export function Switch({ checked, onChange, label, description, disabled, labelHidden, className }: SwitchProps): React.JSX.Element {
  const id = useId()
  return (
    <label className={cx(styles.row, disabled && styles.disabled, className)}>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className={styles.input}
        checked={checked}
        disabled={disabled}
        aria-describedby={description ? `${id}-desc` : undefined}
        onChange={(e) => onChange(e.currentTarget.checked)}
      />
      <span className={styles.track} aria-hidden="true">
        <span className={styles.thumb} />
      </span>
      <span className={cx(styles.text, labelHidden && 'visually-hidden')}>
        <span className={styles.label}>{label}</span>
        {description && (
          <span id={`${id}-desc`} className={styles.description}>
            {description}
          </span>
        )}
      </span>
    </label>
  )
}
