interface Props {
  message: string
  tone?: 'error' | 'info'
  onClose?: () => void
}

export function Notice({ message, tone = 'error', onClose }: Props): React.JSX.Element {
  return (
    <div className={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <span>{message}</span>
      {onClose && (
        <button type="button" className="link-button" onClick={onClose}>
          Đóng
        </button>
      )}
    </div>
  )
}
