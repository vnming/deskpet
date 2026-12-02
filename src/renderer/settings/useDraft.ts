// Giá trị nháp cho ô nhập/thanh trượt: hiển thị ngay khi người dùng thao tác,
// chỉ lưu (gọi commit) khi dừng thao tác một lúc. Tránh ghi file cấu hình liên tục.
import { useEffect, useRef, useState } from 'react'

export function useDraft<T>(saved: T, commit: (value: T) => void, delayMs = 400): [T, (value: T) => void] {
  const [draft, setDraft] = useState(saved)
  const editing = useRef(false)
  const timer = useRef<number | null>(null)
  const commitRef = useRef(commit)
  commitRef.current = commit

  // Giá trị đã lưu đổi từ nơi khác (và người dùng không đang sửa): đồng bộ lại.
  useEffect(() => {
    if (!editing.current) setDraft(saved)
  }, [saved])

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    []
  )

  function change(value: T): void {
    editing.current = true
    setDraft(value)
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      timer.current = null
      editing.current = false
      commitRef.current(value)
    }, delayMs)
  }

  return [draft, change]
}
