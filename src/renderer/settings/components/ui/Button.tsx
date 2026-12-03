import type { ButtonHTMLAttributes, ReactNode } from 'react'
import styles from './Button.module.css'
import { cx } from './cx'

export type ButtonVariant = 'secondary' | 'primary' | 'ghost' | 'danger'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'md' | 'sm'
  /** Icon đứng trước chữ. */
  icon?: ReactNode
  /** Nút bật/tắt đang ở trạng thái bật (đặt aria-pressed). */
  pressed?: boolean
  /** Nút chỉ có icon (vuông/tròn). Dùng IconButton để bắt buộc có nhãn. */
  iconOnly?: boolean
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  pressed,
  iconOnly,
  className,
  type = 'button',
  children,
  ...rest
}: ButtonProps): React.JSX.Element {
  return (
    <button
      type={type}
      aria-pressed={pressed}
      className={cx(
        styles.button,
        styles[variant],
        size === 'sm' && styles.sm,
        iconOnly && styles.iconOnly,
        pressed && styles.pressed,
        className
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
}
