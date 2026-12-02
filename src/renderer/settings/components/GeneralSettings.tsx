import type { AppInfo } from '../../../shared/ipc'
import type { AppSettings } from '../../../shared/types'

interface Props {
  settings: AppSettings
  appInfo: AppInfo | null
}

export function GeneralSettings({ settings, appInfo }: Props): React.JSX.Element {
  const update = (patch: Partial<AppSettings>): void => {
    void window.settingsApi.updateSettings(patch)
  }

  return (
    <section className="card general" aria-labelledby="general-title">
      <h3 id="general-title">Hiển thị &amp; khởi động</h3>

      <label className="switch-row">
        <input
          type="checkbox"
          role="switch"
          checked={settings.petVisible}
          onChange={(e) => update({ petVisible: e.currentTarget.checked })}
        />
        <span className="switch" aria-hidden="true" />
        <span className="switch-text">
          <span>Hiện nhân vật</span>
          <span className="muted">Tắt để tạm ẩn nhân vật khỏi màn hình.</span>
        </span>
      </label>

      <label className="switch-row">
        <input
          type="checkbox"
          role="switch"
          checked={settings.autoStart}
          onChange={(e) => update({ autoStart: e.currentTarget.checked })}
        />
        <span className="switch" aria-hidden="true" />
        <span className="switch-text">
          <span>Khởi động cùng Windows</span>
          <span className="muted">
            {appInfo && !appInfo.autoStartSupported
              ? 'Bản dev: chỉ lưu lựa chọn, chỉ đăng ký thật ở bản cài đặt.'
              : 'Tự chạy DeskPet khi đăng nhập Windows.'}
          </span>
        </span>
      </label>
    </section>
  )
}
