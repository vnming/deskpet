import { PackageX, ShieldCheck, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { AppInfo } from '../../../shared/ipc'
import { Page } from '../components/layout/Page'
import type { UninstallChoices } from '../../../shared/types'
import { versionLabel } from '../../../shared/version'
import { Button, Card, Checkbox, ChibiFace, Modal, Tag, Toast, useToast } from '../components/ui'
import styles from './AboutPage.module.css'

const NOTHING: UninstallChoices = { characters: false, reminders: false, settings: false, cache: false }

const CHOICES: { key: keyof UninstallChoices; label: string; description: string }[] = [
  { key: 'characters', label: 'Nhân vật đã import', description: 'Ảnh nhân vật cùng lời thoại, kích thước, điểm neo của từng nhân vật.' },
  { key: 'reminders', label: 'Lịch nhắc việc', description: 'Toàn bộ lời nhắc đã tạo.' },
  { key: 'settings', label: 'Cài đặt', description: 'Hành vi, giao diện, bong bóng thoại, pomodoro: đưa về mặc định.' },
  { key: 'cache', label: 'Bộ nhớ đệm', description: 'Dữ liệu tạm của app (cache, tuỳ chọn hiển thị nhỏ như thu gọn danh sách).' }
]

export function AboutPage({ appInfo }: { appInfo: AppInfo | null }): React.JSX.Element {
  const toast = useToast()
  const [confirming, setConfirming] = useState(false)
  const [choices, setChoices] = useState<UninstallChoices>(NOTHING)
  const [starting, setStarting] = useState(false)
  const supported = appInfo?.uninstallSupported ?? false

  async function uninstall(): Promise<void> {
    setConfirming(false)
    setStarting(true)
    try {
      const result = await window.settingsApi.uninstall(choices)
      if (!result.ok) {
        toast.show(result.error, 'danger')
        setStarting(false)
      }
    } catch {
      toast.show('Không mở được trình gỡ cài đặt.', 'danger')
      setStarting(false)
    }
  }

  return (
    <Page title="Giới thiệu">
      <Card>
        <div className={styles.hero}>
          <ChibiFace size={112} />
          <div className={styles.heroText}>
            <h3 className={styles.name}>DeskPet</h3>
            {appInfo && <Tag tone="primary">Phiên bản {versionLabel(appInfo.version)}</Tag>}
            <p className={styles.tagline}>
              Một bạn thú nhỏ sống trên màn hình của bạn: đi dạo trên taskbar, đứng trên cửa sổ, nhắc việc và trò chuyện
              bằng tiếng Việt.
            </p>
          </div>
        </div>
      </Card>

      <Card title="Riêng tư" icon={<ShieldCheck size={20} />}>
        <p>
          DeskPet chạy hoàn toàn trên máy bạn. Không có mạng, không có telemetry: ảnh nhân vật, lời thoại và lịch nhắc
          chỉ nằm trong thư mục dữ liệu của ứng dụng.
        </p>
      </Card>

      <Card
        title="Gỡ cài đặt"
        icon={<PackageX size={20} />}
        description="Mở trình gỡ cài đặt của Windows rồi đóng DeskPet."
      >
        <p className={styles.note}>
          Mặc định dữ liệu ở <code>%APPDATA%\deskpet</code> được giữ lại. Bạn chọn được phần muốn xoá ở bước tiếp theo.
        </p>
        <div>
          <Button
            variant="danger"
            icon={<Trash2 size={18} aria-hidden="true" />}
            disabled={!supported || starting}
            onClick={() => {
              setChoices(NOTHING)
              setConfirming(true)
            }}
          >
            {starting ? 'Đang mở trình gỡ…' : 'Gỡ cài đặt DeskPet…'}
          </Button>
        </div>
        {!supported && (
          <p className={styles.note}>Chỉ có ở bản đã cài bằng bộ cài (bản đang chạy là bản dev hoặc bản chạy không cần cài).</p>
        )}
      </Card>

      <Modal
        open={confirming}
        title="Gỡ cài đặt DeskPet"
        onClose={() => setConfirming(false)}
        actions={
          <>
            <Button onClick={() => setConfirming(false)}>Huỷ</Button>
            <Button variant="danger" icon={<Trash2 size={18} aria-hidden="true" />} onClick={() => void uninstall()}>
              Gỡ cài đặt
            </Button>
          </>
        }
      >
        <div className={styles.uninstall}>
          <p>DeskPet sẽ đóng lại và trình gỡ cài đặt của Windows sẽ mở ra. Chọn dữ liệu muốn xoá cùng lúc:</p>
          <div className={styles.choices}>
            {CHOICES.map((c) => (
              <Checkbox
                key={c.key}
                checked={choices[c.key]}
                onChange={(on) => setChoices((prev) => ({ ...prev, [c.key]: on }))}
                label={c.label}
                description={c.description}
              />
            ))}
          </div>
          {Object.values(choices).every(Boolean) ? (
            <Toast tone="warning" message="Đã chọn tất cả: xoá sạch thư mục dữ liệu của DeskPet sau khi gỡ." />
          ) : Object.values(choices).some(Boolean) ? (
            <Toast tone="warning" message="Phần đã chọn bị xoá ngay khi bấm Gỡ cài đặt, kể cả nếu sau đó bạn huỷ trình gỡ." />
          ) : (
            <p className={styles.note}>Không chọn gì: dữ liệu được giữ nguyên, cài lại sẽ dùng tiếp.</p>
          )}
        </div>
      </Modal>
    </Page>
  )
}
