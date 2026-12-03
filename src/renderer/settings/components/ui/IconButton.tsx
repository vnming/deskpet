import type { ReactNode } from 'react'
import { Button, type ButtonProps } from './Button'

interface IconButtonProps extends Omit<ButtonProps, 'icon' | 'iconOnly' | 'children' | 'aria-label'> {
  /** Nhãn đọc cho trình đọc màn hình, cũng hiện làm tooltip. */
  label: string
  icon: ReactNode
}

export function IconButton({ label, icon, variant = 'ghost', ...rest }: IconButtonProps): React.JSX.Element {
  return (
    <Button variant={variant} iconOnly aria-label={label} title={label} {...rest}>
      {icon}
    </Button>
  )
}
