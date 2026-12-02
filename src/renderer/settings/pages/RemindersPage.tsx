import { useEffect, useState } from 'react'
import { POMODORO_PHASE_LABELS, phaseDurationMs } from '../../../shared/pomodoro'
import { localDateKey, nextDueAt } from '../../../shared/schedule'
import type { AppConfig, PomodoroConfig, Reminder, ReminderInput } from '../../../shared/types'
import { Notice } from '../components/Notice'
import { useDraft } from '../useDraft'

const WEEKDAYS = [
  { value: 1, short: 'T2' },
  { value: 2, short: 'T3' },
  { value: 3, short: 'T4' },
  { value: 4, short: 'T5' },
  { value: 5, short: 'T6' },
  { value: 6, short: 'T7' },
  { value: 0, short: 'CN' }
]

/** Đồng hồ cho giao diện: cập nhật mỗi `intervalMs`. */
function useNow(intervalMs: number): number {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

function formatDateTime(ms: number, now: number): string {
  const date = new Date(ms)
  const time = date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  const today = localDateKey(new Date(now))
  const tomorrow = localDateKey(new Date(now + 86_400_000))
  const key = localDateKey(date)
  if (key === today) return `hôm nay ${time}`
  if (key === tomorrow) return `ngày mai ${time}`
  return `${date.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' })} ${time}`
}

function describeSchedule(r: Pick<Reminder, 'repeat' | 'date' | 'time' | 'weekdays'>): string {
  if (r.repeat === 'daily') return `Hằng ngày lúc ${r.time}`
  if (r.repeat === 'weekly') {
    const days = WEEKDAYS.filter((d) => r.weekdays.includes(d.value)).map((d) => d.short)
    return `${days.join(', ')} lúc ${r.time}`
  }
  const [y, m, d] = r.date.split('-')
  return `${d}/${m}/${y} lúc ${r.time}`
}

function defaultInput(): ReminderInput {
  const soon = new Date(Date.now() + 10 * 60_000)
  soon.setMinutes(Math.ceil(soon.getMinutes() / 5) * 5, 0, 0)
  return {
    text: '',
    enabled: true,
    repeat: 'once',
    date: localDateKey(soon),
    time: `${String(soon.getHours()).padStart(2, '0')}:${String(soon.getMinutes()).padStart(2, '0')}`,
    weekdays: [1, 2, 3, 4, 5],
    sound: true,
    notify: true
  }
}

function toInput(r: Reminder): ReminderInput {
  const { text, enabled, repeat, date, time, weekdays, sound, notify } = r
  return { text, enabled, repeat, date: date || localDateKey(new Date()), time, weekdays, sound, notify }
}

export function RemindersPage({ config }: { config: AppConfig }): React.JSX.Element {
  const now = useNow(30_000)
  /** null = không mở form; 'new' = tạo mới; còn lại = id đang sửa. */
  const [editing, setEditing] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const editingReminder = editing && editing !== 'new' ? config.reminders.find((r) => r.id === editing) : undefined

  async function save(input: ReminderInput): Promise<void> {
    try {
      await window.settingsApi.saveReminder(editing === 'new' ? null : editing, input)
      setEditing(null)
      setError(null)
    } catch {
      setError('Không lưu được lời nhắc. Kiểm tra lại nội dung và lịch.')
    }
  }

  async function toggle(r: Reminder): Promise<void> {
    await window.settingsApi.saveReminder(r.id, { ...toInput(r), enabled: !r.enabled })
  }

  async function remove(r: Reminder): Promise<void> {
    if (!window.confirm(`Xoá lời nhắc "${r.text}"?`)) return
    await window.settingsApi.deleteReminder(r.id)
    if (editing === r.id) setEditing(null)
  }

  return (
    <>
      <header className="page-header">
        <h2>Nhắc việc</h2>
        <p className="muted">
          Đến giờ, nhân vật dừng lại và nhắc bạn bằng bong bóng (kèm âm thanh và thông báo Windows nếu bật). Lịch được
          lưu lại sau khi tắt máy.
        </p>
      </header>
      {error && <Notice message={error} onClose={() => setError(null)} />}

      <section className="card stack" aria-labelledby="reminders-title">
        <div className="card-header">
          <h3 id="reminders-title">Lời nhắc</h3>
          {editing === null && (
            <button type="button" className="button small primary" onClick={() => setEditing('new')}>
              + Thêm lời nhắc
            </button>
          )}
        </div>

        {editing !== null && (
          <ReminderForm
            key={editing}
            initial={editingReminder ? toInput(editingReminder) : defaultInput()}
            isNew={editing === 'new'}
            onSave={(input) => void save(input)}
            onCancel={() => setEditing(null)}
          />
        )}

        {config.reminders.length === 0 && editing === null ? (
          <p className="muted">Chưa có lời nhắc nào.</p>
        ) : (
          <ul className="reminder-list">
            {config.reminders.map((r) => {
              const next = nextDueAt(r, now)
              const status = !r.enabled
                ? 'Đang tắt'
                : r.snoozedUntil !== null
                  ? `Đang hoãn tới ${formatDateTime(r.snoozedUntil, now)}`
                  : next === null
                    ? 'Đã nhắc xong'
                    : `Lần tới: ${formatDateTime(next, now)}`
              return (
                <li key={r.id} className={`reminder-row${r.enabled ? '' : ' disabled'}`}>
                  <label className="switch-row compact" title={r.enabled ? 'Tắt lời nhắc' : 'Bật lời nhắc'}>
                    <input
                      type="checkbox"
                      role="switch"
                      checked={r.enabled}
                      aria-label={`Bật lời nhắc ${r.text}`}
                      onChange={() => void toggle(r)}
                    />
                    <span className="switch" aria-hidden="true" />
                  </label>
                  <div className="reminder-main">
                    <span className="reminder-text">{r.text}</span>
                    <span className="muted small">
                      {describeSchedule(r)} · {status}
                      {!r.sound && ' · không âm thanh'}
                    </span>
                  </div>
                  <div className="row-actions">
                    <button type="button" className="button small ghost" onClick={() => void window.settingsApi.testReminder(r.id)}>
                      Thử
                    </button>
                    <button type="button" className="button small ghost" onClick={() => setEditing(r.id)}>
                      Sửa
                    </button>
                    <button type="button" className="button small ghost danger" onClick={() => void remove(r)}>
                      Xoá
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <PomodoroCard config={config} />
    </>
  )
}

interface FormProps {
  initial: ReminderInput
  isNew: boolean
  onSave(input: ReminderInput): void
  onCancel(): void
}

function ReminderForm({ initial, isNew, onSave, onCancel }: FormProps): React.JSX.Element {
  const [input, setInput] = useState(initial)
  const set = (patch: Partial<ReminderInput>): void => setInput((prev) => ({ ...prev, ...patch }))

  const problems: string[] = []
  if (!input.text.trim()) problems.push('Nhập nội dung lời nhắc.')
  if (!/^\d{2}:\d{2}$/.test(input.time)) problems.push('Chọn giờ nhắc.')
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
    <form
      className="reminder-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (problems.length === 0) onSave({ ...input, text: input.text.trim() })
      }}
    >
      <label className="field">
        <span className="field-label-text">Nhân vật sẽ nói</span>
        <input
          type="text"
          value={input.text}
          maxLength={300}
          autoFocus
          placeholder="Ví dụ: Đến giờ họp nhóm rồi!"
          onChange={(e) => set({ text: e.currentTarget.value })}
        />
      </label>

      <div className="segmented" role="radiogroup" aria-label="Lặp lại">
        {(
          [
            ['once', 'Một lần'],
            ['daily', 'Hằng ngày'],
            ['weekly', 'Hằng tuần']
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={input.repeat === value}
            className={input.repeat === value ? 'pressed' : ''}
            onClick={() => set({ repeat: value })}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="form-row">
        {input.repeat === 'once' && (
          <label className="field">
            <span className="field-label-text">Ngày</span>
            <input type="date" value={input.date} onChange={(e) => set({ date: e.currentTarget.value })} />
          </label>
        )}
        <label className="field">
          <span className="field-label-text">Giờ</span>
          <input type="time" value={input.time} onChange={(e) => set({ time: e.currentTarget.value })} />
        </label>
      </div>

      {input.repeat === 'weekly' && (
        <div className="weekday-picker" role="group" aria-label="Các ngày trong tuần">
          {WEEKDAYS.map((d) => (
            <button
              key={d.value}
              type="button"
              aria-pressed={input.weekdays.includes(d.value)}
              className={`chip${input.weekdays.includes(d.value) ? ' pressed' : ''}`}
              onClick={() => toggleDay(d.value)}
            >
              {d.short}
            </button>
          ))}
        </div>
      )}

      <div className="form-row">
        <label className="check">
          <input type="checkbox" checked={input.sound} onChange={(e) => set({ sound: e.currentTarget.checked })} />
          Phát âm thanh
        </label>
        <label className="check">
          <input type="checkbox" checked={input.notify} onChange={(e) => set({ notify: e.currentTarget.checked })} />
          Hiện thông báo Windows
        </label>
      </div>

      {problems.length > 0 && input.text.trim() !== '' && <p className="form-problem">{problems[0]}</p>}

      <div className="form-actions">
        <button type="button" className="button" onClick={onCancel}>
          Huỷ
        </button>
        <button type="submit" className="button primary" disabled={problems.length > 0}>
          {isNew ? 'Thêm lời nhắc' : 'Lưu thay đổi'}
        </button>
      </div>
    </form>
  )
}

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function PomodoroCard({ config }: { config: AppConfig }): React.JSX.Element {
  const running = config.pomodoro
  const now = useNow(running ? 1000 : 60_000)
  const pomo = config.settings.pomodoro

  return (
    <section className="card stack" aria-labelledby="pomodoro-title">
      <div className="card-header">
        <h3 id="pomodoro-title">Pomodoro</h3>
        <div className="row-actions">
          {running ? (
            <>
              <button type="button" className="button small" onClick={() => void window.settingsApi.pomodoro('skip')}>
                Sang pha kế tiếp
              </button>
              <button type="button" className="button small danger" onClick={() => void window.settingsApi.pomodoro('stop')}>
                Dừng
              </button>
            </>
          ) : (
            <button type="button" className="button small primary" onClick={() => void window.settingsApi.pomodoro('start')}>
              Bắt đầu
            </button>
          )}
        </div>
      </div>

      {running && (
        <div className="pomodoro-status" role="timer" aria-live="off">
          <span className="pomodoro-phase">{POMODORO_PHASE_LABELS[running.phase]}</span>
          <span className="pomodoro-time">{formatCountdown(running.endsAt - now)}</span>
          <progress
            max={phaseDurationMs(running.phase, pomo)}
            value={Math.min(phaseDurationMs(running.phase, pomo), Math.max(0, now - running.startedAt))}
          />
          <span className="muted small">
            Đã xong {running.completedWork} phiên · nghỉ dài sau mỗi {pomo.cyclesBeforeLongBreak} phiên
          </span>
        </div>
      )}

      <div className="pomodoro-config">
        <NumberField label="Làm việc (phút)" value={pomo.workMinutes} min={1} max={180} field="workMinutes" />
        <NumberField label="Nghỉ ngắn (phút)" value={pomo.shortBreakMinutes} min={1} max={60} field="shortBreakMinutes" />
        <NumberField label="Nghỉ dài (phút)" value={pomo.longBreakMinutes} min={1} max={120} field="longBreakMinutes" />
        <NumberField
          label="Nghỉ dài sau (phiên)"
          value={pomo.cyclesBeforeLongBreak}
          min={1}
          max={12}
          field="cyclesBeforeLongBreak"
        />
      </div>
      <p className="muted small">Thay đổi thời lượng áp dụng từ pha kế tiếp.</p>
    </section>
  )
}

interface NumberFieldProps {
  label: string
  value: number
  min: number
  max: number
  field: keyof PomodoroConfig
}

function NumberField({ label, value, min, max, field }: NumberFieldProps): React.JSX.Element {
  const [draft, setDraft] = useDraft(String(value), (text) => {
    const n = Number(text)
    if (Number.isFinite(n) && n >= min && n <= max) void window.settingsApi.updateSettings({ pomodoro: { [field]: Math.round(n) } })
  }, 600)
  return (
    <label className="field">
      <span className="field-label-text">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={draft}
        onChange={(e) => setDraft(e.currentTarget.value)}
        className="number-input"
      />
    </label>
  )
}
