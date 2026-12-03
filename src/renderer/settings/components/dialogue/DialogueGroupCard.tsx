import { Dices, Play, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { DIALOGUE_GROUP_LABELS, DIALOGUE_MAX_LENGTH, DIALOGUE_MAX_LINES } from '../../../../shared/constants'
import type { CharacterProfile, DialogueGroup } from '../../../../shared/types'
import { Button, Card, IconButton, Tag, TextInput } from '../ui'
import styles from './DialogueGroupCard.module.css'

const GROUP_HINTS: Record<DialogueGroup, string> = {
  idle: 'Nói ngẫu nhiên theo chu kỳ khi đang rảnh.',
  click: 'Nói khi bạn click vào nhân vật.',
  drag: 'Nói khi bạn nhấc nhân vật lên.',
  morning: 'Nói một lần mỗi sáng (5:00–11:00) khi bạn bắt đầu dùng máy.'
}

/** Chờ người dùng dừng gõ chừng này rồi mới lưu, tránh ghi file cấu hình sau mỗi phím. */
const SAVE_DELAY_MS = 800

interface Row {
  key: number
  text: string
}

interface Props {
  character: CharacterProfile
  group: DialogueGroup
  onPreview(text: string): void
}

const cleanLines = (rows: Row[]): string[] => rows.map((r) => r.text.trim()).filter(Boolean)

/** Một nhóm lời thoại dạng thẻ: mỗi câu một dòng (sửa, nói thử, xoá), thêm câu mới ở cuối. Chỉ gửi nhóm này khi lưu. */
export function DialogueGroupCard({ character, group, onPreview }: Props): React.JSX.Element {
  const saved = character.dialogue[group]
  const savedKey = saved.join('\n')
  const idBase = useId()

  const nextKey = useRef(0)
  const makeRows = (lines: string[]): Row[] => lines.map((text) => ({ key: nextKey.current++, text }))
  const [rows, setRows] = useState<Row[]>(() => makeRows(saved))

  /** Nội dung đã gửi lên main gần nhất (dạng nối chuỗi) để biết khi nào có thay đổi thật. */
  const sentKey = useRef(savedKey)
  const timer = useRef<number | null>(null)
  const pending = useRef<string[] | null>(null)
  const focusKey = useRef<number | null>(null)
  const characterId = character.id

  const flush = useCallback(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
    const lines = pending.current
    pending.current = null
    if (!lines) return
    const key = lines.join('\n')
    if (key === sentKey.current) return
    sentKey.current = key
    void window.settingsApi.updateCharacter(characterId, { dialogue: { [group]: lines } })
  }, [characterId, group])

  // Rời trang khi còn bản nháp chưa lưu: lưu nốt thay vì bỏ mất.
  useEffect(() => flush, [flush])

  // Cấu hình đổi từ nơi khác (hoặc main chuẩn hoá lại): đồng bộ, trừ khi đang sửa dở.
  useEffect(() => {
    if (savedKey !== sentKey.current && timer.current === null && pending.current === null) {
      sentKey.current = savedKey
      setRows(makeRows(saved))
    }
  }, [savedKey])

  useEffect(() => {
    if (focusKey.current === null) return
    document.getElementById(`${idBase}-${focusKey.current}`)?.focus()
    focusKey.current = null
  })

  function update(next: Row[]): void {
    setRows(next)
    pending.current = cleanLines(next)
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(flush, SAVE_DELAY_MS)
  }

  function addRow(afterIndex = rows.length - 1): void {
    if (rows.length >= DIALOGUE_MAX_LINES) return
    const row: Row = { key: nextKey.current++, text: '' }
    focusKey.current = row.key
    update([...rows.slice(0, afterIndex + 1), row, ...rows.slice(afterIndex + 1)])
  }

  function previewRandom(): void {
    const lines = cleanLines(rows)
    const line = lines[Math.floor(Math.random() * lines.length)]
    if (line) onPreview(line)
  }

  const count = cleanLines(rows).length
  const label = DIALOGUE_GROUP_LABELS[group]

  return (
    <Card
      title={label}
      description={GROUP_HINTS[group]}
      actions={
        <>
          <Tag tone={count >= DIALOGUE_MAX_LINES ? 'warning' : 'neutral'}>
            {count}/{DIALOGUE_MAX_LINES} câu
          </Tag>
          <Button size="sm" variant="ghost" icon={<Dices size={16} aria-hidden="true" />} disabled={count === 0} onClick={previewRandom}>
            Thử ngẫu nhiên
          </Button>
        </>
      }
    >
      {rows.length === 0 ? (
        <p className={styles.empty}>Chưa có câu nào. Thêm một câu để nhân vật có gì để nói.</p>
      ) : (
        <ul className={styles.list}>
          {rows.map((row, index) => (
            <li key={row.key} className={styles.row}>
              <TextInput
                id={`${idBase}-${row.key}`}
                fieldClassName={styles.input}
                aria-label={`${label}: câu ${index + 1}`}
                value={row.text}
                maxLength={DIALOGUE_MAX_LENGTH}
                placeholder="Nhập một câu…"
                spellCheck={false}
                onChange={(e) => update(rows.map((r) => (r.key === row.key ? { ...r, text: e.currentTarget.value } : r)))}
                onBlur={flush}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addRow(index)
                  }
                }}
              />
              <IconButton
                label="Nói thử câu này"
                size="sm"
                icon={<Play size={16} />}
                disabled={row.text.trim() === ''}
                onClick={() => onPreview(row.text.trim())}
              />
              <IconButton
                label="Xoá câu này"
                size="sm"
                icon={<Trash2 size={16} />}
                onClick={() => update(rows.filter((r) => r.key !== row.key))}
              />
            </li>
          ))}
        </ul>
      )}
      <div>
        <Button size="sm" icon={<Plus size={16} aria-hidden="true" />} disabled={rows.length >= DIALOGUE_MAX_LINES} onClick={() => addRow()}>
          Thêm câu
        </Button>
      </div>
    </Card>
  )
}
