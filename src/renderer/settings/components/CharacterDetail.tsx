import { useState } from 'react'
import { MAX_SHOWN_CHARACTERS } from '../../../shared/constants'
import type { CharacterPatch, CharacterProfile } from '../../../shared/types'
import { frameSize } from '../../../shared/sprite'
import { AnimationSettings } from './AnimationSettings'
import { SizeSlider } from './SizeSlider'
import { SpritePreview } from './SpritePreview'

/** Kích thước tối đa của khung xem trước trong Settings (px). */
const PREVIEW_BOX = 220

interface Props {
  character: CharacterProfile
  /** Đang hiện trên màn hình. */
  isShown: boolean
  /** Là nhân vật chính (đầu danh sách: nhận nhắc việc, chào buổi sáng). */
  isPrimary: boolean
  /** Còn hiện thêm được nhân vật không (chưa đủ số lượng tối đa). */
  canShowMore: boolean
  petVisible: boolean
  onError(message: string): void
}

export function CharacterDetail({
  character,
  isShown,
  isPrimary,
  canShowMore,
  petVisible,
  onError
}: Props): React.JSX.Element {
  const [name, setName] = useState(character.name)

  async function update(patch: CharacterPatch): Promise<void> {
    try {
      await window.settingsApi.updateCharacter(character.id, patch)
    } catch {
      onError('Không lưu được thay đổi.')
    }
  }

  async function setShown(shown: boolean): Promise<void> {
    try {
      const ok = await window.settingsApi.setShown(character.id, shown)
      if (!ok) onError(`Chỉ hiện được tối đa ${MAX_SHOWN_CHARACTERS} nhân vật cùng lúc.`)
    } catch {
      onError('Không đổi được trạng thái hiện.')
    }
  }

  function commitName(): void {
    const trimmed = name.trim()
    if (!trimmed) setName(character.name)
    else if (trimmed !== character.name) void update({ name: trimmed })
  }

  async function remove(): Promise<void> {
    if (!window.confirm(`Xoá nhân vật "${character.name}"? Ảnh đã import cũng sẽ bị xoá.`)) return
    try {
      await window.settingsApi.removeCharacter(character.id)
    } catch {
      onError('Không xoá được nhân vật.')
    }
  }

  // Khung xem trước: hiển thị đúng kích thước thật, thu nhỏ nếu không vừa khung.
  const frame = frameSize(character)
  const realW = frame.width * character.scale
  const realH = frame.height * character.scale
  const fit = Math.min(1, PREVIEW_BOX / Math.max(realW, realH))

  return (
    <section className="card detail" aria-labelledby="detail-title">
      <div className="detail-preview checker" style={{ width: PREVIEW_BOX + 32, height: PREVIEW_BOX + 32 }}>
        <SpritePreview
          character={character}
          width={Math.round(realW * fit)}
          height={Math.round(realH * fit)}
          label={`Ảnh nhân vật ${character.name}`}
        />
        {fit < 1 && <span className="preview-note">Xem trước thu nhỏ {Math.round(fit * 100)}%</span>}
      </div>

      <div className="detail-form">
        <div className="detail-heading">
          <h3 id="detail-title">{character.name}</h3>
          <span className="muted">
            Ảnh gốc {character.naturalWidth}×{character.naturalHeight} px
            {character.sheet &&
              ` · khung ${Math.round(frame.width)}×${Math.round(frame.height)} px × ${character.sheet.frameCount}`}
          </span>
        </div>

        <div className="field">
          <label htmlFor="character-name">Tên</label>
          <input
            id="character-name"
            type="text"
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.currentTarget.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
          />
        </div>

        <SizeSlider character={character} onCommit={(scale) => void update({ scale })} />

        <div className="field">
          <span className="field-label-text">Hướng</span>
          <button
            type="button"
            className={`button toggle${character.flipped ? ' pressed' : ''}`}
            aria-pressed={character.flipped}
            onClick={() => void update({ flipped: !character.flipped })}
          >
            ⇋ Lật ngang
          </button>
          <span className="muted">Bật nếu nhân vật đi giật lùi (ảnh gốc nhìn sang trái).</span>
        </div>

        <AnimationSettings character={character} onChange={(sheet) => void update({ sheet })} />

        <label className="switch-row">
          <input
            type="checkbox"
            role="switch"
            checked={isShown}
            disabled={!isShown && !canShowMore}
            onChange={(e) => void setShown(e.currentTarget.checked)}
          />
          <span className="switch" aria-hidden="true" />
          <span className="switch-text">
            <span>Hiện trên màn hình</span>
            <span className="muted">
              {!isShown && !canShowMore
                ? `Đã hiện đủ ${MAX_SHOWN_CHARACTERS} nhân vật. Ẩn bớt một nhân vật khác trước.`
                : 'Có thể hiện nhiều nhân vật cùng lúc.'}
            </span>
          </span>
        </label>

        {isShown && !petVisible && (
          <p className="hint">Đang ẩn tất cả nhân vật. Bật “Hiện nhân vật” trong Cài đặt chung để xem trực tiếp.</p>
        )}
        {!isShown && <p className="hint">Thay đổi chỉ hiện trực tiếp trên màn hình khi nhân vật đang hiện.</p>}

        <div className="actions">
          {isPrimary ? (
            <span className="badge large" title="Nhân vật chính nhận nhắc việc và chào buổi sáng">
              Nhân vật chính
            </span>
          ) : (
            <button
              type="button"
              className="button"
              title="Nhân vật chính nhận nhắc việc và chào buổi sáng"
              onClick={() =>
                void window.settingsApi.makePrimary(character.id).catch(() => onError('Không đổi được nhân vật chính.'))
              }
            >
              Đặt làm nhân vật chính
            </button>
          )}
          <button type="button" className="button danger" onClick={() => void remove()}>
            Xoá
          </button>
        </div>
      </div>
    </section>
  )
}
