// Thẻ "Hiển thị & khởi động".
import { Monitor } from 'lucide-react'
import type { AppInfo } from '../../../shared/ipc'
import type { AppSettings } from '../../../shared/types'
import { Card, Switch } from './ui'

interface Props {
  settings: AppSettings
  appInfo: AppInfo | null
}

export function GeneralSettings({ settings, appInfo }: Props): React.JSX.Element {
  const update = (patch: Partial<AppSettings>): void => {
    void window.settingsApi.updateSettings(patch)
  }

  return (
    <Card title="Hiển thị & khởi động" icon={<Monitor size={20} />}>
      <Switch
        checked={settings.petVisible}
        onChange={(petVisible) => update({ petVisible })}
        label="Hiện nhân vật"
        description="Tắt để tạm ẩn tất cả nhân vật khỏi màn hình."
      />
      <Switch
        checked={settings.autoHideFullscreen}
        onChange={(autoHideFullscreen) => update({ autoHideFullscreen })}
        label="Tự ẩn khi có ứng dụng toàn màn hình"
        description="Khi bạn chơi game, xem video hay trình chiếu toàn màn hình, nhân vật trên màn hình đó tạm ẩn."
      />
      <Switch
        checked={settings.autoStart}
        onChange={(autoStart) => update({ autoStart })}
        label="Khởi động cùng Windows"
        description={
          appInfo && !appInfo.autoStartSupported
            ? 'Bản dev: chỉ lưu lựa chọn, chỉ đăng ký thật ở bản cài đặt.'
            : 'Tự chạy DeskPet khi đăng nhập Windows.'
        }
      />
    </Card>
  )
}
