// Cấu hình hoạt ảnh: ảnh tĩnh/GIF, hoặc sprite sheet (lưới khung hình).
import type { KeyboardEvent } from 'react'
import { guessSheet } from '../../../shared/sprite'
import type { CharacterProfile, SpriteSheet } from '../../../shared/types'
import { useDraft } from '../useDraft'
import styles from './AnimationSettings.module.css'
import { Toast, TextInput, cx } from './ui'

interface Props {
  character: CharacterProfile
  onChange(sheet: SpriteSheet | null): void
}

const isGif = (file: string): boolean => file.toLowerCase().endsWith('.gif')

export function AnimationSettings({ character, onChange }: Props): React.JSX.Element {
  const { sheet } = character
  const gif = isGif(character.imageFile)

  const options = [
    { id: 'single', label: gif ? 'GIF (tự chạy)' : 'Ảnh tĩnh', checked: !sheet, disabled: false, select: () => onChange(null) },
    {
      id: 'sheet',
      label: 'Sprite sheet',
      checked: !!sheet,
      disabled: gif,
      select: () => onChange(sheet ?? guessSheet(character.naturalWidth, character.naturalHeight))
    }
  ]

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    const enabled = options.filter((o) => !o.disabled)
    const index = enabled.findIndex((o) => o.checked)
    const step = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1
    const next = enabled[(index + step + enabled.length) % enabled.length]
    if (next && !next.checked) next.select()
  }

  return (
    <div className={styles.animation}>
      <span className={styles.label} id="animation-label">
        Hoạt ảnh
      </span>
      <div role="radiogroup" aria-labelledby="animation-label" className={styles.segmented} onKeyDown={onKeyDown}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={o.checked}
            disabled={o.disabled}
            tabIndex={o.checked ? 0 : -1}
            className={cx(styles.segment, o.checked && styles.active)}
            onClick={o.select}
          >
            {o.label}
          </button>
        ))}
      </div>
      {gif && (
        <Toast
          tone="info"
          message="GIF tự chạy liên tục nên tốn CPU hơn (khoảng 1–2% mỗi nhân vật). Sprite sheet PNG/WebP tiết kiệm hơn vì tự chạy chậm lại khi nhân vật đứng yên và dừng khi ngủ."
        />
      )}
      {sheet && <SheetFields sheet={sheet} onChange={onChange} />}
    </div>
  )
}

function SheetFields({ sheet, onChange }: { sheet: SpriteSheet; onChange(sheet: SpriteSheet): void }): React.JSX.Element {
  const [draft, setDraft] = useDraft(sheet, onChange, 500)
  const set = (patch: Partial<SpriteSheet>): void => {
    const next = { ...draft, ...patch }
    // Đổi số cột/hàng thì số khung mặc định = cả lưới.
    if (patch.columns !== undefined || patch.rows !== undefined) next.frameCount = next.columns * next.rows
    next.frameCount = Math.min(next.frameCount, next.columns * next.rows)
    setDraft(next)
  }
  const num = (value: string, min: number, max: number): number =>
    Math.min(max, Math.max(min, Math.round(Number(value) || min)))

  return (
    <div className={styles.fields}>
      <TextInput
        type="number"
        label="Số cột"
        min={1}
        max={64}
        value={draft.columns}
        onChange={(e) => set({ columns: num(e.currentTarget.value, 1, 64) })}
      />
      <TextInput
        type="number"
        label="Số hàng"
        min={1}
        max={64}
        value={draft.rows}
        onChange={(e) => set({ rows: num(e.currentTarget.value, 1, 64) })}
      />
      <TextInput
        type="number"
        label="Số khung hình"
        min={1}
        max={draft.columns * draft.rows}
        value={draft.frameCount}
        onChange={(e) => set({ frameCount: num(e.currentTarget.value, 1, draft.columns * draft.rows) })}
      />
      <TextInput
        type="number"
        label="Tốc độ (khung/giây)"
        min={1}
        max={60}
        value={draft.fps}
        onChange={(e) => set({ fps: num(e.currentTarget.value, 1, 60) })}
      />
    </div>
  )
}
