import { Clock, Pencil, Play, Trash2, VolumeX } from 'lucide-react'
import { nextDueAt } from '../../../../shared/schedule'
import type { Reminder } from '../../../../shared/types'
import { IconButton, Switch, Tag, cx } from '../ui'
import { describeRepeat, describeTime, formatDateTime } from './reminderUtils'
import styles from './ReminderCard.module.css'

interface Props {
  reminder: Reminder
  now: number
  onToggle(): void
  onTest(): void
  onEdit(): void
  onDelete(): void
}

/** Một lịch nhắc dạng thẻ: công tắc bật/tắt ngay trên thẻ, thẻ tag cho lặp/giờ/trạng thái, nút thử/sửa/xoá. */
export function ReminderCard({ reminder: r, now, onToggle, onTest, onEdit, onDelete }: Props): React.JSX.Element {
  const next = nextDueAt(r, now)
  const snoozed = r.enabled && r.snoozedUntil !== null
  const finished = r.enabled && !snoozed && next === null

  return (
    <li className={cx(styles.card, !r.enabled && styles.off)}>
      <div className={styles.main}>
        <Switch
          checked={r.enabled}
          onChange={onToggle}
          label={r.text}
          description={
            !r.enabled
              ? 'Đang tắt'
              : snoozed
                ? `Đang hoãn tới ${formatDateTime(r.snoozedUntil as number, now)}`
                : next === null
                  ? 'Đã nhắc xong'
                  : `Lần tới: ${formatDateTime(next, now)}`
          }
        />
        <div className={styles.tags}>
          <Tag tone="primary">{describeRepeat(r)}</Tag>
          <Tag icon={<Clock size={12} aria-hidden="true" />}>{describeTime(r)}</Tag>
          {snoozed && <Tag tone="warning">Hoãn</Tag>}
          {finished && <Tag tone="success">Xong</Tag>}
          {!r.sound && (
            <Tag icon={<VolumeX size={12} aria-hidden="true" />}>Không âm thanh</Tag>
          )}
          {!r.notify && <Tag>Không thông báo</Tag>}
        </div>
      </div>
      <div className={styles.actions}>
        <IconButton label="Thử nhắc ngay" size="sm" icon={<Play size={16} />} onClick={onTest} />
        <IconButton label="Sửa lời nhắc" size="sm" icon={<Pencil size={16} />} onClick={onEdit} />
        <IconButton label="Xoá lời nhắc" size="sm" icon={<Trash2 size={16} />} onClick={onDelete} />
      </div>
    </li>
  )
}
