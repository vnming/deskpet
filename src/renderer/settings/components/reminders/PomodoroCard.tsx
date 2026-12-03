import { Play, SkipForward, Square, Timer } from 'lucide-react'
import { POMODORO_PHASE_LABELS, phaseDurationMs } from '../../../../shared/pomodoro'
import type { AppConfig, PomodoroConfig } from '../../../../shared/types'
import { useDraft } from '../../useDraft'
import { Button, Card, Tag, TextInput } from '../ui'
import { formatCountdown, useNow } from './reminderUtils'
import styles from './PomodoroCard.module.css'

export function PomodoroCard({ config }: { config: AppConfig }): React.JSX.Element {
  const running = config.pomodoro
  const now = useNow(running ? 1000 : 60_000)
  const pomo = config.settings.pomodoro

  return (
    <Card
      title="Pomodoro"
      description="Làm việc theo từng phiên, nhân vật báo khi tới giờ nghỉ."
      icon={<Timer size={20} />}
      tone={running ? 'primary' : 'default'}
      actions={
        running ? (
          <>
            <Button size="sm" icon={<SkipForward size={16} aria-hidden="true" />} onClick={() => void window.settingsApi.pomodoro('skip')}>
              Sang pha kế tiếp
            </Button>
            <Button size="sm" variant="danger" icon={<Square size={16} aria-hidden="true" />} onClick={() => void window.settingsApi.pomodoro('stop')}>
              Dừng
            </Button>
          </>
        ) : (
          <Button size="sm" variant="primary" icon={<Play size={16} aria-hidden="true" />} onClick={() => void window.settingsApi.pomodoro('start')}>
            Bắt đầu
          </Button>
        )
      }
    >
      {running && (
        <div className={styles.status} role="timer" aria-live="off">
          <div className={styles.statusHead}>
            <Tag tone="primary">{POMODORO_PHASE_LABELS[running.phase]}</Tag>
            <span className={styles.time}>{formatCountdown(running.endsAt - now)}</span>
          </div>
          <progress
            className={styles.progress}
            max={phaseDurationMs(running.phase, pomo)}
            value={Math.min(phaseDurationMs(running.phase, pomo), Math.max(0, now - running.startedAt))}
          />
          <span className={styles.note}>
            Đã xong {running.completedWork} phiên · nghỉ dài sau mỗi {pomo.cyclesBeforeLongBreak} phiên
          </span>
        </div>
      )}

      <div className={styles.config}>
        <NumberField label="Làm việc (phút)" value={pomo.workMinutes} min={1} max={180} field="workMinutes" />
        <NumberField label="Nghỉ ngắn (phút)" value={pomo.shortBreakMinutes} min={1} max={60} field="shortBreakMinutes" />
        <NumberField label="Nghỉ dài (phút)" value={pomo.longBreakMinutes} min={1} max={120} field="longBreakMinutes" />
        <NumberField label="Nghỉ dài sau (phiên)" value={pomo.cyclesBeforeLongBreak} min={1} max={12} field="cyclesBeforeLongBreak" />
      </div>
      <p className={styles.note}>Thay đổi thời lượng áp dụng từ pha kế tiếp.</p>
    </Card>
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
  const [draft, setDraft] = useDraft(
    String(value),
    (text) => {
      const n = Number(text)
      if (Number.isFinite(n) && n >= min && n <= max) {
        void window.settingsApi.updateSettings({ pomodoro: { [field]: Math.round(n) } })
      }
    },
    600
  )
  return (
    <TextInput
      label={label}
      type="number"
      min={min}
      max={max}
      value={draft}
      onChange={(e) => setDraft(e.currentTarget.value)}
    />
  )
}
