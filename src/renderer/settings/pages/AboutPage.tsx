import { Heart, ShieldCheck } from 'lucide-react'
import type { AppInfo } from '../../../shared/ipc'
import { Page } from '../components/layout/Page'
import { Card, ChibiFace, Tag } from '../components/ui'
import styles from './AboutPage.module.css'

export function AboutPage({ appInfo }: { appInfo: AppInfo | null }): React.JSX.Element {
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

      <Card title="Làm bằng" icon={<Heart size={20} />}>
        <p>Electron, React và TypeScript. Font Nunito, icon Lucide, đều được đóng gói sẵn trong ứng dụng.</p>
      </Card>
    </Page>
  )
}
