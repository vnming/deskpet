import { ChevronDown } from 'lucide-react'
import { useId, type ReactNode, type SelectHTMLAttributes } from 'react'
import styles from './Field.module.css'
import selectStyles from './Select.module.css'
import { cx } from './cx'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: ReactNode
  hint?: ReactNode
  fieldClassName?: string
}

/** <select> gốc (đúng bàn phím, đúng trình đọc màn hình) với giao diện của theme. Truyền <option> làm children. */
export function Select({ label, hint, fieldClassName, className, id, children, ...rest }: SelectProps): React.JSX.Element {
  const auto = useId()
  const selectId = id ?? auto
  return (
    <div className={cx(styles.field, fieldClassName)}>
      {label && (
        <label htmlFor={selectId} className={styles.label}>
          {label}
        </label>
      )}
      <div className={selectStyles.wrap}>
        <select
          id={selectId}
          className={cx(styles.control, selectStyles.select, className)}
          aria-describedby={hint ? `${selectId}-hint` : undefined}
          {...rest}
        >
          {children}
        </select>
        <ChevronDown className={selectStyles.chevron} size={18} aria-hidden="true" />
      </div>
      {hint && (
        <span id={`${selectId}-hint`} className={styles.hint}>
          {hint}
        </span>
      )}
    </div>
  )
}
