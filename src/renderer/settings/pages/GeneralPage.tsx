import { useEffect, useState } from 'react'
import { DND_FOREVER, DND_OPTIONS_MINUTES } from '../../../shared/constants'
import type { AppInfo } from '../../../shared/ipc'
import type { AppConfig, AppSettings } from '../../../shared/types'
import { BehaviorSettings } from '../components/BehaviorSettings'
import { GeneralSettings } from '../components/GeneralSettings'
import { useDraft } from '../useDraft'

export function GeneralPage({ config, appInfo }: { config: AppConfig; appInfo: AppInfo | null }): React.JSX.Element {
  return (
    <>
      <header className="page-header">
        <h2>Cài đặt chung</h2>
      </header>
      <DoNotDisturbCard settings={config.settings} />
      <BehaviorSettings settings={config.settings} />
      <SoundCard settings={config.settings} />
      <GeneralSettings settings={config.settings} appInfo={appInfo} />
    </>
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
    <section className={`card stack${active ? ' dnd-active' : ''}`} aria-labelledby="dnd-title">
      <div className="card-header">
        <h3 id="dnd-title">Không làm phiền</h3>
        {active && <span className="badge large">Đang bật {untilText}</span>}
      </div>
      <p className="muted">
        Tạm ẩn nhân vật. Lời nhắc vẫn hiện bằng thông báo Windows (không phát âm thanh của DeskPet).
      </p>
      <div className="row-actions wrap">
        {active && (
          <button type="button" className="button primary" onClick={() => set(null)}>
            Tắt ngay
          </button>
        )}
        {DND_OPTIONS_MINUTES.map((minutes) => (
          <button key={minutes} type="button" className="button" onClick={() => set(Date.now() + minutes * 60_000)}>
            {minutes < 60 ? `${minutes} phút` : `${minutes / 60} giờ`}
          </button>
        ))}
        <button type="button" className="button" onClick={() => set(DND_FOREVER)}>
          Tới khi tôi tắt
        </button>
      </div>
    </section>
  )
}

function SoundCard({ settings }: { settings: AppSettings }): React.JSX.Element {
  const [volume, setVolume] = useDraft(Math.round(settings.soundVolume * 100), (v) => {
    void window.settingsApi.updateSettings({ soundVolume: v / 100 })
  })
  return (
    <section className="card stack" aria-labelledby="sound-title">
      <h3 id="sound-title">Âm thanh</h3>
      <div className="field">
        <div className="field-label">
          <label htmlFor="volume">Âm lượng tiếng chuông nhắc việc</label>
          <output htmlFor="volume" className="value">
            {volume}%
          </output>
        </div>
        <input
          id="volume"
          className="full-width"
          type="range"
          min={0}
          max={100}
          step={5}
          value={volume}
          onChange={(e) => setVolume(Number(e.currentTarget.value))}
        />
      </div>
    </section>
  )
}
