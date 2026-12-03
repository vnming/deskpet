import { useId } from 'react'
import styles from './Segmented.module.css'

interface SegmentedProps<T extends string> {
  /** Nhãn cho trình đọc màn hình và hiện phía trên nhóm nút. */
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange(value: T): void
}

/** Chọn một trong vài lựa chọn ngắn: nhóm radio gốc (mũi tên đổi lựa chọn) vẽ thành viên thuốc. */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>): React.JSX.Element {
  const name = useId()
  return (
    <div className={styles.field}>
      <span className={styles.label}>{label}</span>
      <div role="radiogroup" aria-label={label} className={styles.group}>
        {options.map((option) => (
          <label key={option.value} className={styles.option}>
            <input
              type="radio"
              name={name}
              className={styles.radio}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span className={styles.pill}>{option.label}</span>
          </label>
        ))}
      </div>
    </div>
  )
}
