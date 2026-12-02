import { useState } from 'react'
import { characterAssetUrl } from '../../../shared/constants'
import type { CharacterPatch, CharacterProfile } from '../../../shared/types'
import { SizeSlider } from './SizeSlider'

/** Kích thước tối đa của khung xem trước trong Settings (px). */
const PREVIEW_BOX = 220

interface Props {
  character: CharacterProfile
  isActive: boolean
  petVisible: boolean
  onError(message: string): void
}

export function CharacterDetail({ character, isActive, petVisible, onError }: Props): React.JSX.Element {
  const [name, setName] = useState(character.name)

  async function update(patch: CharacterPatch): Promise<void> {
    try {
      await window.settingsApi.updateCharacter(character.id, patch)
    } catch {
      onError('Không lưu được thay đổi.')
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
  const realW = character.naturalWidth * character.scale
  const realH = character.naturalHeight * character.scale
  const fit = Math.min(1, PREVIEW_BOX / Math.max(realW, realH))

  return (
    <section className="card detail" aria-labelledby="detail-title">
      <div className="detail-preview checker" style={{ width: PREVIEW_BOX + 32, height: PREVIEW_BOX + 32 }}>
        <img
          src={characterAssetUrl(character.id, character.imageFile)}
          alt={`Ảnh nhân vật ${character.name}`}
          style={{
            width: Math.round(realW * fit),
            height: Math.round(realH * fit),
            transform: character.flipped ? 'scaleX(-1)' : undefined
          }}
        />
        {fit < 1 && <span className="preview-note">Xem trước thu nhỏ {Math.round(fit * 100)}%</span>}
      </div>

      <div className="detail-form">
        <div className="detail-heading">
          <h2 id="detail-title">{character.name}</h2>
          <span className="muted">
            Ảnh gốc {character.naturalWidth}×{character.naturalHeight} px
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

        {isActive && !petVisible && (
          <p className="hint">Nhân vật đang bị ẩn. Bật “Hiện nhân vật” bên dưới để xem trực tiếp trên màn hình.</p>
        )}
        {!isActive && <p className="hint">Thay đổi chỉ hiện trực tiếp trên màn hình khi nhân vật đang được dùng.</p>}

        <div className="actions">
          {isActive ? (
            <span className="badge large">Đang dùng</span>
          ) : (
            <button
              type="button"
              className="button primary"
              onClick={() => void window.settingsApi.setActive(character.id).catch(() => onError('Không đổi được nhân vật.'))}
            >
              Dùng nhân vật này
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
