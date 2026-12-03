import { MoonStar, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { DND_FOREVER, DND_OPTIONS_MINUTES } from '../../../shared/constants'
import type { AppInfo } from '../../../shared/ipc'
import type { AppConfig, AppSettings } from '../../../shared/types'
import { BehaviorSettings } from '../components/BehaviorSettings'
import { GeneralSettings } from '../components/GeneralSettings'
import { Page } from '../components/layout/Page'
import { Button, Card, Slider, Tag } from '../components/ui'
import { useDraft } from '../useDraft'
import styles from './BehaviorPage.module.css'

export function BehaviorPage({ config, appInfo }: { config: AppConfig; appInfo: AppInfo | null }): React.JSX.Element {
  return (
    <Page title="Hành vi" description="Nhân vật đi lại, hiện ra và lên tiếng như thế nào.">
      <DoNotDisturbCard settings={config.settings} />
      <BehaviorSettings settings={config.settings} />
      <GeneralSettings settings={config.settings} appInfo={appInfo} />
      <SoundCard settings={config.settings} />
    </Page>
  )
}

function DoNotDisturbCard({ settings }: { settings: AppSettings }): React.JSX.Element {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const until = settings.doNotDisturbUntil
  const active = until !== null && until > now
  const set = (value: number | null): void => {
    void window.settingsApi.updateSettings({ doNotDisturbUntil: value })
  }
  const untilText =
    until === null
      ? ''
      : until >= DND_FOREVER
        ? 'tới khi bạn tắt'
        : `tới ${new Date(until).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`

  return (
    <Card
      title="Không làm phiền"
      description="Tạm ẩn nhân vật. Lời nhắc vẫn hiện bằng thông báo Windows (không phát âm thanh của DeskPet)."
      icon={<MoonStar size={20} />}
      tone={active ? 'primary' : 'default'}
      actions={active ? <Tag tone="primary">Đang bật {untilText}</Tag> : undefined}
    >
      <div className={styles.actions}>
        {active && (
          <Button variant="primary" onClick={() => set(null)}>
            Tắt ngay
          </Button>
        )}
        {DND_OPTIONS_MINUTES.map((minutes) => (
          <Button key={minutes} onClick={() => set(Date.now() + minutes * 60_000)}>
            {minutes < 60 ? `${minutes} phút` : `${minutes / 60} giờ`}
          </Button>
        ))}
        <Button onClick={() => set(DND_FOREVER)}>Tới khi tôi tắt</Button>
      </div>
    </Card>
  )
}

function SoundCard({ settings }: { settings: AppSettings }): React.JSX.Element {
  const [volume, setVolume] = useDraft(Math.round(settings.soundVolume * 100), (v) => {
    void window.settingsApi.updateSettings({ soundVolume: v / 100 })
  })
  return (
    <Card title="Âm thanh" icon={<Volume2 size={20} />}>
      <Slider label="Âm lượng tiếng chuông nhắc việc" value={volume} min={0} max={100} step={5} unit="%" onChange={setVolume} />
    </Card>
  )
}
