import { Minus, X } from 'lucide-react'
import { ChibiFace, IconButton, Tag } from '../ui'
import styles from './TitleBar.module.css'

/** Thanh tiêu đề tự vẽ (cửa sổ không có khung Windows). Kéo thanh để di chuyển cửa sổ. */
export function TitleBar({ version }: { version: string | null }): React.JSX.Element {
  return (
    <div className={styles.bar}>
      <ChibiFace size={30} />
      <span className={styles.name}>DeskPet</span>
      {version && <Tag tone="primary">v{version}</Tag>}
      <span className={styles.subtitle}>Cài đặt</span>
      <div className={styles.controls}>
        <IconButton label="Thu nhỏ" icon={<Minus size={18} />} onClick={() => window.settingsApi.windowControl('minimize')} />
        <IconButton label="Đóng" icon={<X size={18} />} className={styles.close} onClick={() => window.settingsApi.windowControl('close')} />
      </div>
    </div>
  )
}
