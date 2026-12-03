// Lưới 3x3 chọn điểm neo: nơi nhân vật "đứng" trên taskbar hoặc mép cửa sổ.
import { useRef, type KeyboardEvent } from 'react'
import type { Anchor } from '../../../shared/types'
import styles from './AnchorGrid.module.css'
import { cx } from './ui'

const STEPS = [0, 0.5, 1] as const
const ROW_NAMES = ['Trên', 'Giữa', 'Dưới'] as const
const COLUMN_NAMES = ['trái', 'giữa', 'phải'] as const
const TOLERANCE = 0.01

function cellLabel(row: number, column: number): string {
  if (row === 1 && column === 1) return 'Chính giữa'
  return `${ROW_NAMES[row]} ${COLUMN_NAMES[column]}`
}

interface Props {
  anchor: Anchor
  onChange(anchor: Anchor): void
}

export function AnchorGrid({ anchor, onChange }: Props): React.JSX.Element {
  const cells = useRef<(HTMLButtonElement | null)[]>([])

  const selectedColumn = STEPS.findIndex((x) => Math.abs(x - anchor.x) < TOLERANCE)
  const selectedRow = STEPS.findIndex((y) => Math.abs(y - anchor.y) < TOLERANCE)
  const hasSelection = selectedColumn >= 0 && selectedRow >= 0
  // Chưa có ô nào được chọn (neo tuỳ ý): cho Tab vào ô mặc định (dưới giữa).
  const tabRow = hasSelection ? selectedRow : 2
  const tabColumn = hasSelection ? selectedColumn : 1

  function choose(row: number, column: number): void {
    const x = STEPS[column]
    const y = STEPS[row]
    if (x === undefined || y === undefined) return
    onChange({ x, y })
    cells.current[row * 3 + column]?.focus()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    let row = tabRow
    let column = tabColumn
    if (event.key === 'ArrowRight') column = Math.min(2, column + 1)
    else if (event.key === 'ArrowLeft') column = Math.max(0, column - 1)
    else if (event.key === 'ArrowDown') row = Math.min(2, row + 1)
    else if (event.key === 'ArrowUp') row = Math.max(0, row - 1)
    else return
    event.preventDefault()
    choose(row, column)
  }

  return (
    <div className={styles.anchor}>
      <div role="radiogroup" aria-label="Điểm neo" className={styles.grid} onKeyDown={onKeyDown}>
        {ROW_NAMES.map((_, row) =>
          COLUMN_NAMES.map((_, column) => {
            const checked = hasSelection && row === selectedRow && column === selectedColumn
            return (
              <button
                key={`${row}-${column}`}
                ref={(el) => {
                  cells.current[row * 3 + column] = el
                }}
                type="button"
                role="radio"
                aria-checked={checked}
                aria-label={cellLabel(row, column)}
                title={cellLabel(row, column)}
                tabIndex={row === tabRow && column === tabColumn ? 0 : -1}
                className={cx(styles.cell, checked && styles.checked)}
                onClick={() => choose(row, column)}
              />
            )
          })
        )}
      </div>
      <p className={styles.note}>
        Điểm neo là chỗ nhân vật “đứng” trên taskbar hoặc mép cửa sổ. Mặc định là dưới giữa (chân nhân vật).
      </p>
    </div>
  )
}
