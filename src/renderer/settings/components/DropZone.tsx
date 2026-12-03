// Khung thả ảnh nhân vật (kéo-thả) hoặc bấm để mở hộp thoại chọn file.
import { ImagePlus } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
import { IMPORT_EXTENSIONS } from '../../../shared/constants'
import styles from './DropZone.module.css'
import { cx } from './ui'

interface Props {
  /** Bấm khung: mở hộp thoại chọn file. */
  onPick(): void
  /** Thả đúng một file. */
  onFile(file: File): void
  /** Thả không hợp lệ (nhiều file, hoặc không phải file). */
  onReject(message: string): void
  busy?: boolean
  /** Gọn hơn, dùng ở cột danh sách. */
  compact?: boolean
  /** Chỉ hiện icon (danh sách đang thu gọn). */
  iconOnly?: boolean
}

const hasFiles = (event: DragEvent): boolean => Array.from(event.dataTransfer.types).includes('Files')

export function DropZone({ onPick, onFile, onReject, busy, compact, iconOnly }: Props): React.JSX.Element {
  const [dragging, setDragging] = useState(false)
  // dragenter/dragleave bắn cho cả phần tử con: đếm để khỏi nhấp nháy.
  const depth = useRef(0)

  function onDragEnter(event: DragEvent): void {
    if (!hasFiles(event)) return
    event.preventDefault()
    depth.current += 1
    setDragging(true)
  }

  function onDragOver(event: DragEvent): void {
    if (!hasFiles(event)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  function onDragLeave(event: DragEvent): void {
    if (!hasFiles(event)) return
    depth.current = Math.max(0, depth.current - 1)
    if (depth.current === 0) setDragging(false)
  }

  function onDrop(event: DragEvent): void {
    event.preventDefault()
    depth.current = 0
    setDragging(false)
    if (busy) return
    const files = Array.from(event.dataTransfer.files)
    const [file] = files
    if (!file) {
      onReject('Hãy thả một file ảnh từ máy của bạn.')
    } else if (files.length > 1) {
      onReject('Mỗi lần chỉ thả được một ảnh.')
    } else {
      onFile(file)
    }
  }

  return (
    <button
      type="button"
      className={cx(styles.zone, compact && styles.compact, iconOnly && styles.iconOnly, dragging && styles.dragging)}
      title={iconOnly ? 'Thêm nhân vật: thả ảnh vào đây hoặc bấm để chọn file' : undefined}
      aria-label={iconOnly ? 'Thêm nhân vật: thả ảnh vào đây hoặc bấm để chọn file' : undefined}
      disabled={busy}
      onClick={onPick}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <span className={styles.icon} aria-hidden="true">
        <ImagePlus size={compact ? 20 : 26} />
      </span>
      {!iconOnly && (
        <>
          <span className={styles.title}>{busy ? 'Đang import…' : dragging ? 'Thả ảnh vào đây nhé!' : 'Thả ảnh vào đây'}</span>
          <span className={styles.hint}>hoặc bấm để chọn file ({IMPORT_EXTENSIONS.join(', ').toUpperCase()})</span>
        </>
      )}
    </button>
  )
}
