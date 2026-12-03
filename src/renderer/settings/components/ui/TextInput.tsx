import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import styles from './Field.module.css'
import { cx } from './cx'

interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: ReactNode
  hint?: ReactNode
  error?: ReactNode
  /** Class của khung ngoài (độ rộng...). */
  fieldClassName?: string
}

export function TextInput({ label, hint, error, fieldClassName, className, id, ...rest }: TextInputProps): React.JSX.Element {
  const auto = useId()
  const inputId = id ?? auto
  const describedBy = [hint ? `${inputId}-hint` : null, error ? `${inputId}-error` : null].filter(Boolean).join(' ')
  return (
    <div className={cx(styles.field, fieldClassName)}>
      {label && (
        <label htmlFor={inputId} className={styles.label}>
          {label}
        </label>
      )}
      <input
        id={inputId}
        type="text"
        className={cx(styles.control, className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        {...rest}
      />
      {hint && (
        <span id={`${inputId}-hint`} className={styles.hint}>
          {hint}
        </span>
      )}
      {error && (
        <span id={`${inputId}-error`} className={styles.error} role="alert">
          {error}
        </span>
      )}
    </div>
  )
}
