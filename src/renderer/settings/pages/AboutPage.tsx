import { PackageX, ShieldCheck, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { AppInfo } from '../../../shared/ipc'
import { Page } from '../components/layout/Page'
import { Button, Card, ChibiFace, ConfirmDialog, Tag, useToast } from '../components/ui'
import styles from './AboutPage.module.css'

export function AboutPage({ appInfo }: { appInfo: AppInfo | null }): React.JSX.Element {
  const toast = useToast()
  const [confirming, setConfirming] = useState(false)
  const [starting, setStarting] = useState(false)
  const supported = appInfo?.uninstallSupported ?? false

  async function uninstall(): Promise<void> {
    setConfirming(false)
    setStarting(true)
    try {
      const result = await window.settingsApi.uninstall()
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
            {appInfo && <Tag tone="primary">Phiên bản {appInfo.version}</Tag>}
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
          Cấu hình, nhân vật đã import và lịch nhắc ở <code>%APPDATA%\deskpet</code> được giữ lại, cài lại sẽ dùng tiếp.
          Muốn xoá sạch thì xoá thư mục đó sau khi gỡ.
        </p>
        <div>
          <Button
            variant="danger"
            icon={<Trash2 size={18} aria-hidden="true" />}
            disabled={!supported || starting}
            onClick={() => setConfirming(true)}
          >
            {starting ? 'Đang mở trình gỡ…' : 'Gỡ cài đặt DeskPet…'}
          </Button>
        </div>
        {!supported && (
          <p className={styles.note}>Chỉ có ở bản đã cài bằng bộ cài (bản đang chạy là bản dev hoặc bản chạy không cần cài).</p>
        )}
      </Card>

      <ConfirmDialog
        open={confirming}
        title="Gỡ cài đặt DeskPet?"
        message="DeskPet sẽ đóng lại và trình gỡ cài đặt của Windows sẽ mở ra. Dữ liệu của bạn vẫn được giữ."
        confirmLabel="Gỡ cài đặt"
        tone="danger"
        onConfirm={() => void uninstall()}
        onCancel={() => setConfirming(false)}
      />
    </Page>
  )
}
