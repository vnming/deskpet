import { characterAssetUrl } from '../../../shared/constants'
import type { CharacterProfile } from '../../../shared/types'

interface Props {
  characters: CharacterProfile[]
  /** Nhân vật đang hiện, theo thứ tự (đầu tiên = nhân vật chính). */
  shownIds: string[]
  selectedId: string | null
  importing: boolean
  onSelect(id: string): void
  onImport(): void
}

export function CharacterList(props: Props): React.JSX.Element {
  const { characters, shownIds, selectedId, importing, onSelect, onImport } = props
  return (
    <nav className="character-list" aria-label="Danh sách nhân vật">
      <div className="list-header">
        <h3>Danh sách</h3>
        <button type="button" className="button small" onClick={onImport} disabled={importing}>
          {importing ? 'Đang import…' : '+ Import ảnh'}
        </button>
      </div>
      <ul>
        {characters.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              className={`character-item${c.id === selectedId ? ' selected' : ''}`}
              aria-current={c.id === selectedId ? 'true' : undefined}
              onClick={() => onSelect(c.id)}
            >
              <span className="thumb checker">
                <img
                  src={characterAssetUrl(c.id, c.imageFile)}
                  alt=""
                  style={c.flipped ? { transform: 'scaleX(-1)' } : undefined}
                />
              </span>
              <span className="character-meta">
                <span className="character-name">{c.name}</span>
                <span className="character-sub">
                  {Math.round(c.scale * 100)}%{shownIds[0] === c.id ? (
                    <span className="badge">Chính</span>
                  ) : shownIds.includes(c.id) ? (
                    <span className="badge subtle">Đang hiện</span>
                  ) : null}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
