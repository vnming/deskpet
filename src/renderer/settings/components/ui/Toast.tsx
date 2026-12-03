import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { IconButton } from './IconButton'
import styles from './Toast.module.css'
import { cx } from './cx'

export type ToastTone = 'info' | 'success' | 'warning' | 'danger'

interface ToastProps {
  tone?: ToastTone
  message: ReactNode
  onClose?(): void
  className?: string
}

const ICONS = { info: Info, success: CircleCheck, warning: TriangleAlert, danger: CircleAlert } as const

/** Một thông báo đơn lẻ (dùng trực tiếp trong trang, hoặc qua ToastProvider để hiện nổi). */
export function Toast({ tone = 'info', message, onClose, className }: ToastProps): React.JSX.Element {
  const Icon = ICONS[tone]
  return (
    <div className={cx(styles.toast, styles[tone], className)} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon size={20} aria-hidden="true" className={styles.icon} />
      <span className={styles.message}>{message}</span>
      {onClose && <IconButton label="Đóng thông báo" size="sm" icon={<X size={16} />} onClick={onClose} />}
    </div>
  )
}

interface ToastEntry {
  id: number
  tone: ToastTone
  message: ReactNode
}

interface ToastApi {
  show(message: ReactNode, tone?: ToastTone): void
}

const ToastContext = createContext<ToastApi | null>(null)

const AUTO_DISMISS_MS = { info: 4000, success: 4000, warning: 7000, danger: 9000 } as const

function ToastItem({ entry, onDismiss }: { entry: ToastEntry; onDismiss(id: number): void }): React.JSX.Element {
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(entry.id), AUTO_DISMISS_MS[entry.tone])
    return () => window.clearTimeout(timer)
  }, [entry, onDismiss])
  return <Toast tone={entry.tone} message={entry.message} onClose={() => onDismiss(entry.id)} />
}

/** Bọc ứng dụng một lần; dùng `useToast().show(...)` ở bất kỳ đâu để hiện thông báo nổi tự tắt. */
export function ToastProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [toasts, setToasts] = useState<ToastEntry[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), [])
  const show = useCallback((message: ReactNode, tone: ToastTone = 'info') => {
    const id = nextId.current++
    setToasts((list) => [...list.slice(-3), { id, tone, message }])
  }, [])
  const api = useMemo(() => ({ show }), [show])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className={styles.stack}>
        {toasts.map((entry) => (
          <ToastItem key={entry.id} entry={entry} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext)
  if (!api) throw new Error('useToast phải nằm trong <ToastProvider>')
  return api
}
