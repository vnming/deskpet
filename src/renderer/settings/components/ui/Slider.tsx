import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react'
import fieldStyles from './Field.module.css'
import styles from './Slider.module.css'
import { cx } from './cx'

interface SliderProps {
  label: ReactNode
  value: number
  min: number
  max: number
  step?: number
  /** Đơn vị hiện cạnh số (vd. "%", "px/giây"). */
  unit?: string
  hint?: ReactNode
  disabled?: boolean
  /** Hiện thêm ô nhập số bên cạnh thanh trượt. */
  showNumberInput?: boolean
  /** Gọi liên tục khi kéo. */
  onChange(value: number): void
  /** Gọi khi người dùng kết thúc thao tác (thả chuột, nhả phím, rời ô số). */
  onCommit?(value: number): void
  className?: string
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  hint,
  disabled,
  showNumberInput,
  onChange,
  onCommit,
  className
}: SliderProps): React.JSX.Element {
  const id = useId()
  const [text, setText] = useState(String(value))
  useEffect(() => setText(String(value)), [value])

  const percent = max > min ? ((clamp(value, min, max) - min) / (max - min)) * 100 : 0

  function commitText(): void {
    const parsed = Number(text)
    if (!Number.isFinite(parsed) || text.trim() === '') {
      setText(String(value))
      return
    }
    const next = clamp(Math.round(parsed / step) * step, min, max)
    setText(String(next))
    if (next !== value) onChange(next)
    onCommit?.(next)
  }

  return (
    <div className={cx(fieldStyles.field, className)}>
      <div className={styles.head}>
        <label htmlFor={id} className={fieldStyles.label}>
          {label}
        </label>
        {!showNumberInput && (
          <output htmlFor={id} className={styles.value}>
            {value}
            {unit && <span className={styles.unit}> {unit}</span>}
          </output>
        )}
      </div>
      <div className={styles.row}>
        <input
          id={id}
          type="range"
          className={styles.range}
          style={{ '--fill': `${percent}%` } as CSSProperties}
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(e) => onChange(Number(e.currentTarget.value))}
          onPointerUp={(e) => onCommit?.(Number(e.currentTarget.value))}
          onKeyUp={(e) => {
            if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End' || e.key.startsWith('Page')) {
              onCommit?.(Number(e.currentTarget.value))
            }
          }}
        />
        {showNumberInput && (
          <span className={styles.number}>
            <input
              type="number"
              className={cx(fieldStyles.control, styles.numberInput)}
              aria-label={typeof label === 'string' ? label : undefined}
              min={min}
              max={max}
              step={step}
              value={text}
              disabled={disabled}
              onChange={(e) => setText(e.currentTarget.value)}
              onBlur={commitText}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitText()
              }}
            />
            {unit && <span className={styles.unit}>{unit}</span>}
          </span>
        )}
      </div>
      {hint && (
        <span id={`${id}-hint`} className={fieldStyles.hint}>
          {hint}
        </span>
      )}
    </div>
  )
}
