import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button } from './Button'
import { IconButton } from './IconButton'
import styles from './Modal.module.css'
import { cx } from './cx'

interface ModalProps {
  open: boolean
  title: string
  onClose(): void
  /** Hàng nút ở cuối hộp thoại. */
  actions?: ReactNode
  /** 'lg' cho hộp thoại có ảnh xem trước. */
  size?: 'md' | 'lg'
  children?: ReactNode
}

/** Hộp thoại dựa trên <dialog> gốc: tự khoá focus bên trong, Esc để đóng, bấm nền để đóng. */
export function Modal({ open, title, onClose, actions, size = 'md', children }: ModalProps): React.JSX.Element {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={cx(styles.dialog, size === 'lg' && styles.lg)}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className={styles.panel}>
        <header className={styles.header}>
          <h3 id={titleId} className={styles.title}>
            {title}
          </h3>
          <IconButton label="Đóng" size="sm" icon={<X size={18} />} onClick={onClose} />
        </header>
        <div className={styles.body}>{children}</div>
        {actions && <footer className={styles.footer}>{actions}</footer>}
      </div>
    </dialog>
  )
}

interface ConfirmDialogProps {
  open: boolean
  title: string
  message: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /** 'danger' cho thao tác xoá. */
  tone?: 'primary' | 'danger'
  onConfirm(): void
  onCancel(): void
}

/** Thay cho window.confirm: cùng giao diện với theme, dùng được bằng bàn phím. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Đồng ý',
  cancelLabel = 'Huỷ',
  tone = 'primary',
  onConfirm,
  onCancel
}: ConfirmDialogProps): React.JSX.Element {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      actions={
        <>
          <Button onClick={onCancel}>{cancelLabel}</Button>
          <Button variant={tone} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p>{message}</p>
    </Modal>
  )
}
