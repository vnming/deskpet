// Thẻ "Di chuyển": đi lang thang, đứng/nhảy lên cửa sổ khác, ngủ khi rảnh.
import { Footprints } from 'lucide-react'
import { SLEEP_AFTER_OPTIONS, WALK_SPEED_MAX, WALK_SPEED_MIN } from '../../../shared/constants'
import type { AppSettings } from '../../../shared/types'
import { useDraft } from '../useDraft'
import { LedgeStatusHint } from './LedgeStatusHint'
import { Card, Select, Slider, Switch } from './ui'

export function BehaviorSettings({ settings }: { settings: AppSettings }): React.JSX.Element {
  const update = (patch: Partial<AppSettings>): void => {
    void window.settingsApi.updateSettings(patch)
  }

  // Thanh trượt hiển thị ngay, chỉ lưu khi dừng kéo (tránh ghi file liên tục).
  const [speed, setSpeed] = useDraft(settings.walkSpeed, (walkSpeed) => update({ walkSpeed }))

  return (
    <Card title="Di chuyển" description="Cách nhân vật đi lại trên màn hình." icon={<Footprints size={20} />}>
      <Switch
        checked={settings.wanderEnabled}
        onChange={(wanderEnabled) => update({ wanderEnabled })}
        label="Đi lang thang"
        description="Nhân vật tự đi qua lại trên taskbar. Tắt để nhân vật đứng yên."
      />

      <Slider
        label="Tốc độ đi"
        value={speed}
        min={WALK_SPEED_MIN}
        max={WALK_SPEED_MAX}
        step={5}
        unit="px/giây"
        disabled={!settings.wanderEnabled}
        onChange={setSpeed}
      />

      <Switch
        checked={settings.running}
        disabled={!settings.wanderEnabled}
        onChange={(running) => update({ running })}
        label="Chạy liên tục"
        description="Nhân vật chạy không nghỉ, nhanh gấp 3 tốc độ đi, tới mép màn hình thì quay đầu (hoặc chạy sang màn hình khác). Đang chạy vẫn thỉnh thoảng bay hoặc lộn vòng (nếu bật bên dưới), nhưng không leo cửa sổ."
      />

      <Switch
        checked={settings.walkOnWindows}
        onChange={(walkOnWindows) => update({ walkOnWindows })}
        label="Đứng trên cửa sổ khác"
        description="Thả nhân vật lên mép trên một cửa sổ để nó đứng và đi trên đó; kéo cửa sổ thì nhân vật đi theo, đóng cửa sổ thì nhân vật rơi xuống."
      />
      <LedgeStatusHint enabled={settings.walkOnWindows} />

      <Switch
        checked={settings.autoClimb}
        disabled={!settings.walkOnWindows}
        onChange={(autoClimb) => update({ autoClimb })}
        label="Tự nhảy lên cửa sổ gần đó"
        description="Khi rảnh, nhân vật thỉnh thoảng nhảy lên mép trên một cửa sổ ở gần (cần bật “Đứng trên cửa sổ khác”)."
      />

      <Switch
        checked={settings.autoFly}
        disabled={!settings.wanderEnabled}
        onChange={(autoFly) => update({ autoFly })}
        label="Tự bay"
        description="Khi rảnh, nhân vật thỉnh thoảng bay lên cao, lượn một lúc rồi rơi xuống (có thể đáp lên cửa sổ). Bảo bay ngay: chuột phải vào nhân vật → Bay lên."
      />

      <Switch
        checked={settings.autoFlip}
        disabled={!settings.wanderEnabled}
        onChange={(autoFlip) => update({ autoFlip })}
        label="Tự nhào lộn"
        description="Khi rảnh, nhân vật thỉnh thoảng nhảy lên lộn một vòng rồi đáp xuống. Bảo nhào lộn ngay: chuột phải vào nhân vật → Nhào lộn."
      />

      <Switch
        checked={settings.crossDisplays}
        onChange={(crossDisplays) => update({ crossDisplays })}
        label="Đi sang màn hình khác"
        description="Khi máy có nhiều màn hình đặt cạnh nhau, nhân vật tự đi qua mép nối (hoặc nhảy sang nếu hai màn hình lệch độ cao)."
      />

      <Switch
        checked={settings.wrapDisplays}
        disabled={!settings.crossDisplays}
        onChange={(wrapDisplays) => update({ wrapDisplays })}
        label="Đi xuyên mép ngoài cùng"
        description="Đi tới tận cùng bên phải của màn hình ngoài cùng thì xuất hiện ở tận cùng bên trái màn hình ngoài cùng phía bên kia, và ngược lại (cần từ 2 màn hình)."
      />

      <Select
        label="Ngủ khi bạn rời máy"
        value={settings.sleepAfterMinutes}
        onChange={(e) => update({ sleepAfterMinutes: Number(e.currentTarget.value) })}
      >
        {SLEEP_AFTER_OPTIONS.map((minutes) => (
          <option key={minutes} value={minutes}>
            {minutes === 0 ? 'Không bao giờ' : `Sau ${minutes} phút không dùng chuột/bàn phím`}
          </option>
        ))}
      </Select>
    </Card>
  )
}
