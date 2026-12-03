import { Check } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import styles from './Checkbox.module.css'
import { cx } from './cx'

interface CheckboxProps {
  checked: boolean
  onChange(checked: boolean): void
  label: ReactNode
  description?: ReactNode
  disabled?: boolean
  className?: string
}

/** Ô đánh dấu: <input type=checkbox> thật (Space để bật/tắt), vẽ lại theo theme. */
export function Checkbox({ checked, onChange, label, description, disabled, className }: CheckboxProps): React.JSX.Element {
  const id = useId()
  return (
    <label className={cx(styles.row, disabled && styles.disabled, className)}>
      <input
        id={id}
        type="checkbox"
        className={styles.input}
        checked={checked}
        disabled={disabled}
        aria-describedby={description ? `${id}-desc` : undefined}
        onChange={(e) => onChange(e.currentTarget.checked)}
      />
      <span className={styles.box} aria-hidden="true">
        <Check size={16} strokeWidth={3.5} />
      </span>
      <span className={styles.text}>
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
