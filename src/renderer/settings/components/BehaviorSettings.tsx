import { useEffect, useRef, useState } from 'react'
import { SLEEP_AFTER_OPTIONS, WALK_SPEED_MAX, WALK_SPEED_MIN } from '../../../shared/constants'
import { LedgeStatusHint } from './LedgeStatusHint'
import type { AppSettings } from '../../../shared/types'

const COMMIT_DELAY_MS = 300

interface Props {
  settings: AppSettings
}

export function BehaviorSettings({ settings }: Props): React.JSX.Element {
  const update = (patch: Partial<AppSettings>): void => {
    void window.settingsApi.updateSettings(patch)
  }

  // Thanh trượt tốc độ: hiển thị ngay, lưu khi dừng kéo (tránh ghi file liên tục).
  const [speed, setSpeed] = useState(settings.walkSpeed)
  const editing = useRef(false)
  const timer = useRef<number | null>(null)
  useEffect(() => {
    if (!editing.current) setSpeed(settings.walkSpeed)
  }, [settings.walkSpeed])
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    []
  )

  function changeSpeed(next: number): void {
    editing.current = true
    setSpeed(next)
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      timer.current = null
      editing.current = false
      update({ walkSpeed: next })
    }, COMMIT_DELAY_MS)
  }

  return (
    <section className="card general" aria-labelledby="behavior-title">
      <h3 id="behavior-title">Hành vi</h3>

      <label className="switch-row">
        <input
          type="checkbox"
          role="switch"
          checked={settings.wanderEnabled}
          onChange={(e) => update({ wanderEnabled: e.currentTarget.checked })}
        />
        <span className="switch" aria-hidden="true" />
        <span className="switch-text">
          <span>Đi lang thang</span>
          <span className="muted">Nhân vật tự đi qua lại trên taskbar. Tắt để nhân vật đứng yên.</span>
        </span>
      </label>

      <label className="switch-row">
        <input
          type="checkbox"
          role="switch"
          checked={settings.walkOnWindows}
          onChange={(e) => update({ walkOnWindows: e.currentTarget.checked })}
        />
        <span className="switch" aria-hidden="true" />
        <span className="switch-text">
          <span>Đứng trên cửa sổ khác</span>
          <span className="muted">
            Thả nhân vật lên mép trên một cửa sổ để nó đứng và đi trên đó; kéo cửa sổ thì nhân vật đi theo, đóng
            cửa sổ thì nhân vật rơi xuống.
          </span>
        </span>
      </label>
      <LedgeStatusHint enabled={settings.walkOnWindows} />

      <label className="switch-row">
        <input
          type="checkbox"
          role="switch"
          checked={settings.autoClimb}
          disabled={!settings.walkOnWindows}
          onChange={(e) => update({ autoClimb: e.currentTarget.checked })}
        />
        <span className="switch" aria-hidden="true" />
        <span className="switch-text">
          <span>Tự nhảy lên cửa sổ gần đó</span>
          <span className="muted">
            Khi rảnh, nhân vật thỉnh thoảng nhảy lên mép trên một cửa sổ ở gần (cần bật “Đứng trên cửa sổ khác”).
          </span>
        </span>
      </label>

      <div className="field">
        <div className="field-label">
          <label htmlFor="walk-speed">Tốc độ đi</label>
          <output htmlFor="walk-speed" className="value">
            {speed} <span className="muted">px/giây</span>
          </output>
        </div>
        <input
          id="walk-speed"
          type="range"
          min={WALK_SPEED_MIN}
          max={WALK_SPEED_MAX}
          step={5}
          value={speed}
          disabled={!settings.wanderEnabled}
          onChange={(e) => changeSpeed(Number(e.currentTarget.value))}
          className="full-width"
        />
      </div>

      <div className="field">
        <label htmlFor="sleep-after">Ngủ khi bạn rời máy</label>
        <select
          id="sleep-after"
          value={settings.sleepAfterMinutes}
          onChange={(e) => update({ sleepAfterMinutes: Number(e.currentTarget.value) })}
        >
          {SLEEP_AFTER_OPTIONS.map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes === 0 ? 'Không bao giờ' : `Sau ${minutes} phút không dùng chuột/bàn phím`}
            </option>
          ))}
        </select>
      </div>
    </section>
  )
}
