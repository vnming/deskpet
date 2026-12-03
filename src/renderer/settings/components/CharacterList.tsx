import { frameSize } from '../../../shared/sprite'
import type { CharacterProfile } from '../../../shared/types'
import checker from './checker.module.css'
import styles from './CharacterList.module.css'
import { SpritePreview } from './SpritePreview'
import { Switch, Tag, cx } from './ui'

interface Props {
  characters: CharacterProfile[]
  /** Nhân vật đang hiện, theo thứ tự (đầu tiên = nhân vật chính). */
  shownIds: string[]
  selectedId: string | null
  onSelect(id: string): void
  /** Bật/tắt hiện nhân vật trên màn hình. */
  onToggleShown(id: string, shown: boolean): void
  /** Còn bật thêm được nhân vật không (chưa đủ số lượng tối đa). */
  canShowMore: boolean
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

export function CharacterList({
  characters,
  shownIds,
  selectedId,
  onSelect,
  onToggleShown,
  canShowMore,
  collapsed
}: Props): React.JSX.Element {
  return (
    <nav aria-label="Danh sách nhân vật">
      <ul className={styles.list}>
        {characters.map((c) => {
          const selected = c.id === selectedId
          const shown = shownIds.includes(c.id)
          const status = shown ? 'Bật' : 'Tắt'
          return (
            <li key={c.id} className={cx(styles.row, collapsed && styles.rowCompact, selected && styles.selected)}>
              <button
                type="button"
                className={cx(styles.item, collapsed && styles.compact)}
                title={collapsed ? `${c.name} (${status})` : undefined}
                aria-label={collapsed ? `${c.name}, đang ${status.toLowerCase()}` : undefined}
                aria-current={selected ? 'true' : undefined}
                onClick={() => onSelect(c.id)}
              >
                <span className={cx(styles.thumb, checker.checker)}>
                  <Thumb character={c} />
                  {collapsed && <span className={cx(styles.dot, shown && styles.dotOn)} aria-hidden="true" />}
                </span>
                {!collapsed && (
                  <span className={styles.meta}>
                    <span className={styles.name}>{c.name}</span>
                    <span className={styles.sub}>
                      <Tag tone={shown ? 'success' : 'neutral'}>{status}</Tag>
                      {shownIds[0] === c.id && <Tag tone="primary">Chính</Tag>}
                    </span>
                  </span>
                )}
              </button>
              {!collapsed && (
                <Switch
                  className={styles.toggle}
                  checked={shown}
                  disabled={!shown && !canShowMore}
                  labelHidden
                  label={`Hiện ${c.name} trên màn hình`}
                  onChange={(next) => onToggleShown(c.id, next)}
                />
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
