import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import styles from './Tabs.module.css'
import { cx } from './cx'

export interface TabItem<T extends string> {
  id: T
  label: string
  icon?: ReactNode
}

interface TabsProps<T extends string> {
  items: readonly TabItem<T>[]
  value: T
  onChange(id: T): void
  /** Nhãn cho trình đọc màn hình (aria-label của tablist). */
  label: string
  /** Tiền tố id: tab có id `${idPrefix}-tab-${id}`, panel tương ứng nên có id `${idPrefix}-panel`. */
  idPrefix: string
  className?: string
}

/** Thanh tab ngang, điều hướng bằng mũi tên / Home / End (roving tabindex). */
export function Tabs<T extends string>({ items, value, onChange, label, idPrefix, className }: TabsProps<T>): React.JSX.Element {
  const refs = useRef(new Map<T, HTMLButtonElement>())

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    const index = items.findIndex((item) => item.id === value)
    let next = index
    if (event.key === 'ArrowRight') next = (index + 1) % items.length
    else if (event.key === 'ArrowLeft') next = (index - 1 + items.length) % items.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = items.length - 1
    else return
    event.preventDefault()
    const target = items[next]
    if (!target) return
    onChange(target.id)
    refs.current.get(target.id)?.focus()
  }

  return (
    <div role="tablist" aria-label={label} className={cx(styles.list, className)} onKeyDown={onKeyDown}>
      {items.map((item) => {
        const selected = item.id === value
        return (
          <button
            key={item.id}
            ref={(el) => {
              if (el) refs.current.set(item.id, el)
              else refs.current.delete(item.id)
            }}
            id={`${idPrefix}-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel`}
            tabIndex={selected ? 0 : -1}
            className={cx(styles.tab, selected && styles.selected)}
            onClick={() => onChange(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        )
      })}
    </div>
  )
}
