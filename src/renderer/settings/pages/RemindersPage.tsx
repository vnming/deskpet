import { BellPlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { AppConfig, Reminder, ReminderInput } from '../../../shared/types'
import { Page } from '../components/layout/Page'
import { PomodoroCard } from '../components/reminders/PomodoroCard'
import { ReminderCard } from '../components/reminders/ReminderCard'
import { ReminderForm } from '../components/reminders/ReminderForm'
import { defaultInput, toInput, useNow } from '../components/reminders/reminderUtils'
import { Button, ConfirmDialog, EmptyState, useToast } from '../components/ui'
import styles from './RemindersPage.module.css'

export function RemindersPage({ config }: { config: AppConfig }): React.JSX.Element {
  const toast = useToast()
  const now = useNow(30_000)
  /** null = không mở form; 'new' = tạo mới; còn lại = id đang sửa. */
  const [editing, setEditing] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Reminder | null>(null)
  const formRef = useRef<HTMLDivElement>(null)

  // Mở form ở chỗ nằm ngoài khung nhìn (danh sách dài) thì cuộn tới để người dùng thấy ngay.
  useEffect(() => {
    if (editing !== null) formRef.current?.scrollIntoView({ block: 'nearest' })
  }, [editing])

  async function save(input: ReminderInput): Promise<void> {
    try {
      await window.settingsApi.saveReminder(editing === 'new' ? null : editing, input)
      setEditing(null)
    } catch {
      toast.show('Không lưu được lời nhắc. Kiểm tra lại nội dung và lịch.', 'danger')
    }
  }

  async function toggle(r: Reminder): Promise<void> {
    try {
      await window.settingsApi.saveReminder(r.id, { ...toInput(r), enabled: !r.enabled })
    } catch {
      toast.show('Không đổi được trạng thái lời nhắc.', 'danger')
    }
  }

  async function confirmDelete(): Promise<void> {
    const target = deleting
    setDeleting(null)
    if (!target) return
    try {
      await window.settingsApi.deleteReminder(target.id)
      if (editing === target.id) setEditing(null)
    } catch {
      toast.show('Không xoá được lời nhắc.', 'danger')
    }
  }

  const form = (isNew: boolean, initial: ReminderInput, key: string): React.JSX.Element => (
    <div ref={formRef}>
      <ReminderForm key={key} initial={initial} isNew={isNew} onSave={(input) => void save(input)} onCancel={() => setEditing(null)} />
    </div>
  )

  return (
    <Page
      title="Nhắc việc"
      description="Đến giờ, nhân vật dừng lại và nhắc bạn bằng bong bóng (kèm âm thanh và thông báo Windows nếu bật). Lịch được lưu lại sau khi tắt máy."
      actions={
        editing === null && config.reminders.length > 0 ? (
          <Button variant="primary" icon={<BellPlus size={18} aria-hidden="true" />} onClick={() => setEditing('new')}>
            Thêm lời nhắc
          </Button>
        ) : undefined
      }
    >
      {editing === 'new' && form(true, defaultInput(), 'new')}

      {config.reminders.length === 0 && editing === null ? (
        <EmptyState
          title="Chưa có lời nhắc nào"
          description="Thêm lời nhắc đầu tiên để nhân vật báo bạn đúng giờ: uống nước, họp nhóm, nghỉ mắt…"
          action={
            <Button variant="primary" icon={<BellPlus size={18} aria-hidden="true" />} onClick={() => setEditing('new')}>
              Thêm lịch
            </Button>
          }
        />
      ) : (
        <ul className={styles.list}>
          {config.reminders.map((r) =>
            editing === r.id ? (
              <li key={r.id}>{form(false, toInput(r), r.id)}</li>
            ) : (
              <ReminderCard
                key={r.id}
                reminder={r}
                now={now}
                onToggle={() => void toggle(r)}
                onTest={() => void window.settingsApi.testReminder(r.id)}
                onEdit={() => setEditing(r.id)}
                onDelete={() => setDeleting(r)}
              />
            )
          )}
        </ul>
      )}

      <PomodoroCard config={config} />

      <ConfirmDialog
        open={deleting !== null}
        title="Xoá lời nhắc?"
        message={deleting ? `Lời nhắc "${deleting.text}" sẽ bị xoá.` : ''}
        confirmLabel="Xoá"
        tone="danger"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </Page>
  )
}
