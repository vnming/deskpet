import { Bell, Pencil } from 'lucide-react'
import { useState } from 'react'
import { REMINDER_INTERVAL_MAX, REMINDER_INTERVAL_MIN } from '../../../../shared/constants'
import type { ReminderInput } from '../../../../shared/types'
import { Button, Card, Switch, TextInput, Toast } from '../ui'
import { Segmented } from './Segmented'
import { WEEKDAYS, formatMinutes } from './reminderUtils'
import styles from './ReminderForm.module.css'

interface Props {
  initial: ReminderInput
  isNew: boolean
  onSave(input: ReminderInput): void
  onCancel(): void
}

const REPEAT_OPTIONS = [
  { value: 'once', label: 'Một lần' },
  { value: 'daily', label: 'Hằng ngày' },
  { value: 'weekly', label: 'Hằng tuần' },
  { value: 'hourly', label: 'Hằng giờ' },
  { value: 'interval', label: 'Mỗi N phút' }
] as const

/** Chọn nhanh khoảng lặp (phút). */
const INTERVAL_PRESETS = [15, 30, 45, 60, 90, 120] as const

const pad = (n: number): string => String(n).padStart(2, '0')

/** Form tạo/sửa lịch nhắc, hiện thẳng trong trang (không dùng hộp thoại) để vừa cửa sổ thấp. */
export function ReminderForm({ initial, isNew, onSave, onCancel }: Props): React.JSX.Element {
  const [input, setInput] = useState(initial)
  const set = (patch: Partial<ReminderInput>): void => setInput((prev) => ({ ...prev, ...patch }))

  const problems: string[] = []
  if (!input.text.trim()) problems.push('Nhập nội dung lời nhắc.')
  if (!/^\d{2}:\d{2}$/.test(input.time)) problems.push('Chọn giờ nhắc.')
  if (input.repeat === 'interval') {
    if (!Number.isInteger(input.intervalMinutes) || input.intervalMinutes < REMINDER_INTERVAL_MIN || input.intervalMinutes > REMINDER_INTERVAL_MAX) {
      problems.push(`Số phút lặp lại phải từ ${REMINDER_INTERVAL_MIN} đến ${REMINDER_INTERVAL_MAX}.`)
    }
    if (!Number.isFinite(new Date(`${input.date}T${input.time}`).getTime())) problems.push('Chọn ngày bắt đầu.')
  }
  if (input.repeat === 'weekly' && input.weekdays.length === 0) problems.push('Chọn ít nhất một ngày trong tuần.')
  if (input.repeat === 'once') {
    const at = new Date(`${input.date}T${input.time}`).getTime()
    if (!Number.isFinite(at)) problems.push('Chọn ngày nhắc.')
    else if (at <= Date.now()) problems.push('Thời điểm nhắc đã qua.')
  }

  function toggleDay(day: number): void {
    set({ weekdays: input.weekdays.includes(day) ? input.weekdays.filter((d) => d !== day) : [...input.weekdays, day] })
  }

  return (
    <Card
      title={isNew ? 'Thêm lời nhắc' : 'Sửa lời nhắc'}
      icon={isNew ? <Bell size={20} /> : <Pencil size={20} />}
      tone="primary"
    >
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault()
          if (problems.length === 0) onSave({ ...input, text: input.text.trim() })
        }}
      >
        <TextInput
          label="Nhân vật sẽ nói"
          value={input.text}
          maxLength={300}
          autoFocus
          placeholder="Ví dụ: Đến giờ họp nhóm rồi!"
          onChange={(e) => set({ text: e.currentTarget.value })}
        />

        <Segmented label="Lặp lại" options={REPEAT_OPTIONS} value={input.repeat} onChange={(repeat) => set({ repeat })} />

        {input.repeat === 'hourly' ? (
          <div className={styles.row}>
            <TextInput
              label="Vào phút thứ"
              type="number"
              min={0}
              max={59}
              value={Number(input.time.slice(3, 5))}
              hint={`Nhắc mỗi giờ vào phút :${input.time.slice(3, 5)} (vd. 09:${input.time.slice(3, 5)}, 10:${input.time.slice(3, 5)}…).`}
              onChange={(e) => {
                const minute = Math.min(59, Math.max(0, Math.round(Number(e.currentTarget.value) || 0)))
                set({ time: `${input.time.slice(0, 2)}:${pad(minute)}` })
              }}
            />
          </div>
        ) : input.repeat === 'interval' ? (
          <>
            <div className={styles.interval}>
              <TextInput
                label="Lặp lại mỗi (phút)"
                type="number"
                min={REMINDER_INTERVAL_MIN}
                max={REMINDER_INTERVAL_MAX}
                value={Number.isFinite(input.intervalMinutes) ? input.intervalMinutes : ''}
                hint={Number.isInteger(input.intervalMinutes) && input.intervalMinutes >= 60 ? `= ${formatMinutes(input.intervalMinutes)}` : undefined}
                onChange={(e) => set({ intervalMinutes: e.currentTarget.value === '' ? Number.NaN : Math.round(Number(e.currentTarget.value)) })}
                fieldClassName={styles.intervalField}
              />
              <div className={styles.chips} role="group" aria-label="Chọn nhanh số phút">
                {INTERVAL_PRESETS.map((m) => (
                  <Button key={m} size="sm" pressed={input.intervalMinutes === m} onClick={() => set({ intervalMinutes: m })}>
                    {formatMinutes(m)}
                  </Button>
                ))}
              </div>
            </div>
            <div className={styles.row}>
              <TextInput label="Bắt đầu từ ngày" type="date" value={input.date} onChange={(e) => set({ date: e.currentTarget.value })} />
              <TextInput label="Lúc" type="time" value={input.time} onChange={(e) => set({ time: e.currentTarget.value })} />
            </div>
          </>
        ) : (
          <div className={styles.row}>
            {input.repeat === 'once' && (
              <TextInput label="Ngày" type="date" value={input.date} onChange={(e) => set({ date: e.currentTarget.value })} />
            )}
            <TextInput label="Giờ" type="time" value={input.time} onChange={(e) => set({ time: e.currentTarget.value })} />
          </div>
        )}

        {input.repeat === 'weekly' && (
          <div className={styles.weekdays}>
            <span className={styles.groupLabel} id="weekday-label">
              Các ngày trong tuần
            </span>
            <div className={styles.chips} role="group" aria-labelledby="weekday-label">
              {WEEKDAYS.map((d) => (
                <Button key={d.value} size="sm" pressed={input.weekdays.includes(d.value)} onClick={() => toggleDay(d.value)}>
                  {d.short}
                </Button>
              ))}
            </div>
          </div>
        )}

        <div className={styles.row}>
          <Switch checked={input.sound} onChange={(sound) => set({ sound })} label="Phát âm thanh" />
          <Switch checked={input.notify} onChange={(notify) => set({ notify })} label="Hiện thông báo Windows" />
        </div>

        {problems.length > 0 && input.text.trim() !== '' && <Toast tone="warning" message={problems[0]} />}

        <div className={styles.actions}>
          <Button onClick={onCancel}>Huỷ</Button>
          <Button type="submit" variant="primary" disabled={problems.length > 0}>
            {isNew ? 'Thêm lời nhắc' : 'Lưu thay đổi'}
          </Button>
        </div>
      </form>
    </Card>
  )
}
