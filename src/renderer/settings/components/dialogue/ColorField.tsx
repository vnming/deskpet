import type { ReactNode } from 'react'
import styles from './ColorField.module.css'

interface ColorFieldProps {
  label: ReactNode
  value: string
  onChange(value: string): void
}

/** Chọn màu: cả ô là một <label> nên bấm đâu cũng mở bảng chọn màu của hệ thống. */
export function ColorField({ label, value, onChange }: ColorFieldProps): React.JSX.Element {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      <span className={styles.control}>
        <input type="color" className={styles.input} value={value} onChange={(e) => onChange(e.currentTarget.value)} />
        <span className={styles.hex}>{value.toUpperCase()}</span>
      </span>
    </label>
  )
}
