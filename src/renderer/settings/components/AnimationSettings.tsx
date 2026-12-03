// Cấu hình hoạt ảnh: ảnh tĩnh/GIF, hoặc sprite sheet (lưới khung hình).
import { guessSheet } from '../../../shared/sprite'
import type { CharacterProfile, SpriteSheet } from '../../../shared/types'
import { useDraft } from '../useDraft'

interface Props {
  character: CharacterProfile
  onChange(sheet: SpriteSheet | null): void
}

const isGif = (file: string): boolean => file.toLowerCase().endsWith('.gif')

export function AnimationSettings({ character, onChange }: Props): React.JSX.Element {
  const { sheet } = character
  const gif = isGif(character.imageFile)

  return (
    <div className="field">
      <span className="field-label-text">Hoạt ảnh</span>
      <div className="segmented" role="radiogroup" aria-label="Kiểu ảnh">
        <button
          type="button"
          role="radio"
          aria-checked={!sheet}
          className={!sheet ? 'pressed' : ''}
          onClick={() => onChange(null)}
        >
          {gif ? 'GIF (tự chạy)' : 'Ảnh tĩnh'}
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={!!sheet}
          disabled={gif}
          className={sheet ? 'pressed' : ''}
          onClick={() => onChange(sheet ?? guessSheet(character.naturalWidth, character.naturalHeight))}
        >
          Sprite sheet
        </button>
      </div>
      {gif && (
        <span className="muted">
          GIF tự chạy liên tục nên tốn CPU hơn (khoảng 1–2% mỗi nhân vật). Sprite sheet PNG/WebP tiết kiệm hơn vì tự chạy
          chậm lại khi nhân vật đứng yên và dừng khi ngủ.
        </span>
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
    <div className="sheet-fields">
      <label className="field">
        <span className="field-label-text">Số cột</span>
        <input
          type="number"
          className="number-input"
          min={1}
          max={64}
          value={draft.columns}
          onChange={(e) => set({ columns: num(e.currentTarget.value, 1, 64) })}
        />
      </label>
      <label className="field">
        <span className="field-label-text">Số hàng</span>
        <input
          type="number"
          className="number-input"
          min={1}
          max={64}
          value={draft.rows}
          onChange={(e) => set({ rows: num(e.currentTarget.value, 1, 64) })}
        />
      </label>
      <label className="field">
        <span className="field-label-text">Số khung hình</span>
        <input
          type="number"
          className="number-input"
          min={1}
          max={draft.columns * draft.rows}
          value={draft.frameCount}
          onChange={(e) => set({ frameCount: num(e.currentTarget.value, 1, draft.columns * draft.rows) })}
        />
      </label>
      <label className="field">
        <span className="field-label-text">Tốc độ (khung/giây)</span>
        <input
          type="number"
          className="number-input"
          min={1}
          max={60}
          value={draft.fps}
          onChange={(e) => set({ fps: num(e.currentTarget.value, 1, 60) })}
        />
      </label>
    </div>
  )
}
