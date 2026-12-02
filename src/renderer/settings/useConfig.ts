// Hook lấy cấu hình từ main và tự cập nhật khi main báo thay đổi.
import { useEffect, useState } from 'react'
import type { AppInfo } from '../../shared/ipc'
import type { AppConfig } from '../../shared/types'

export function useConfig(): { config: AppConfig | null; appInfo: AppInfo | null } {
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null)

  useEffect(() => {
    const api = window.settingsApi
    let alive = true
    const unsubscribe = api.onConfigChanged((next) => setConfig(next))
    void api.getConfig().then((initial) => {
      if (alive) setConfig((current) => current ?? initial)
    })
    void api.getAppInfo().then((info) => {
      if (alive) setAppInfo(info)
    })
    return () => {
      alive = false
      unsubscribe()
    }
  }, [])

  return { config, appInfo }
}
