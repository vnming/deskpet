import { frameSize } from '../../../shared/sprite'
import type { CharacterProfile } from '../../../shared/types'
import checker from './checker.module.css'
import styles from './CharacterList.module.css'
import { SpritePreview } from './SpritePreview'
import { Tag, cx } from './ui'

interface Props {
  characters: CharacterProfile[]
  /** Nhân vật đang hiện, theo thứ tự (đầu tiên = nhân vật chính). */
  shownIds: string[]
  selectedId: string | null
  onSelect(id: string): void
  /** Thu gọn: chỉ hiện ảnh thu nhỏ (tên nằm trong tooltip và nhãn đọc màn hình). */
  collapsed?: boolean
}

/** Ảnh thu nhỏ 40px: sprite sheet chỉ hiện khung đầu, không chạy hoạt ảnh. */
function Thumb({ character }: { character: CharacterProfile }): React.JSX.Element {
  const frame = frameSize(character)
  const fit = 40 / Math.max(frame.width, frame.height)
  return (
    <SpritePreview
      character={character}
      width={Math.round(frame.width * fit)}
      height={Math.round(frame.height * fit)}
      animate={false}
    />
  )
}

export function CharacterList({ characters, shownIds, selectedId, onSelect, collapsed }: Props): React.JSX.Element {
  return (
    <nav aria-label="Danh sách nhân vật">
      <ul className={styles.list}>
        {characters.map((c) => {
          const selected = c.id === selectedId
          return (
            <li key={c.id}>
              <button
                type="button"
                className={cx(styles.item, collapsed && styles.compact, selected && styles.selected)}
                title={collapsed ? c.name : undefined}
                aria-label={collapsed ? c.name : undefined}
                aria-current={selected ? 'true' : undefined}
                onClick={() => onSelect(c.id)}
              >
                <span className={cx(styles.thumb, checker.checker)}>
                  <Thumb character={c} />
                </span>
                {!collapsed && (
                  <span className={styles.meta}>
                    <span className={styles.name}>{c.name}</span>
                    <span className={styles.sub}>
                      <span>{Math.round(c.scale * 100)}%</span>
                      {shownIds[0] === c.id ? (
                        <Tag tone="primary">Chính</Tag>
                      ) : shownIds.includes(c.id) ? (
                        <Tag tone="success">Đang hiện</Tag>
                      ) : null}
                    </span>
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
