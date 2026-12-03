import { MessageCircleHeart, MessageSquareQuote, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  BUBBLE_DURATION_MAX,
  BUBBLE_DURATION_MIN,
  BUBBLE_FONTS,
  BUBBLE_FONT_SIZE_MAX,
  BUBBLE_FONT_SIZE_MIN,
  CHAT_INTERVAL_OPTIONS,
  DIALOGUE_GROUP_LABELS,
  TYPING_SPEED_MAX
} from '../../../shared/constants'
import type { AppConfig, BubbleStyle, DialogueGroup } from '../../../shared/types'
import { BubblePreview } from '../components/dialogue/BubblePreview'
import { ColorField } from '../components/dialogue/ColorField'
import { DialogueGroupCard } from '../components/dialogue/DialogueGroupCard'
import { Page } from '../components/layout/Page'
import { Button, Card, EmptyState, Select, Slider, useToast } from '../components/ui'
import { useDraft } from '../useDraft'
import styles from './DialoguePage.module.css'

const GROUPS = Object.keys(DIALOGUE_GROUP_LABELS) as DialogueGroup[]
const PREVIEW_TEXT = 'Xin chào! Mình nói được tiếng Việt có dấu: ắ ằ ẳ ẵ ặ, ơ ư đ.'

export function DialoguePage({ config }: { config: AppConfig }): React.JSX.Element {
  const toast = useToast()
  const [characterId, setCharacterId] = useState<string | null>(config.shownCharacterIds[0] ?? null)

  useEffect(() => {
    if (!characterId || !config.characters.some((c) => c.id === characterId)) {
      setCharacterId(config.shownCharacterIds[0] ?? config.characters[0]?.id ?? null)
    }
  }, [config, characterId])

  const character = config.characters.find((c) => c.id === characterId) ?? null

  async function preview(text: string): Promise<void> {
    try {
      const ok = await window.settingsApi.previewSpeech({ text })
      if (!ok) toast.show('Không có nhân vật nào đang hiện để nói thử. Bật "Hiện nhân vật" trong tab Hành vi.', 'warning')
    } catch {
      toast.show('Không phát thử được lời thoại.', 'danger')
    }
  }

  return (
    <Page
      title="Lời thoại & bong bóng"
      description="Mỗi nhóm là một thẻ, mỗi câu một dòng. Nhân vật chọn ngẫu nhiên một câu trong nhóm tương ứng."
      actions={
        config.characters.length > 1 ? (
          <Select
            label="Nhân vật"
            value={characterId ?? ''}
            onChange={(e) => setCharacterId(e.currentTarget.value)}
            fieldClassName={styles.characterSelect}
          >
            {config.characters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        ) : undefined
      }
    >
      {character ? (
        <div className={styles.groups}>
          {GROUPS.map((group) => (
            <DialogueGroupCard key={`${character.id}-${group}`} character={character} group={group} onPreview={(text) => void preview(text)} />
          ))}
        </div>
      ) : (
        <EmptyState title="Chưa có nhân vật" description="Import một nhân vật ở tab Nhân vật rồi quay lại soạn lời thoại." />
      )}

      <BubbleStyleCard style={config.settings.bubble} onPreview={() => void preview(PREVIEW_TEXT)} />

      <Card title="Tự nói chuyện" description="Khi rảnh, nhân vật tự nói một câu trong nhóm “Khi rảnh”." icon={<MessageCircleHeart size={20} />}>
        <Select
          label="Nói một câu ngẫu nhiên"
          value={config.settings.chatIntervalMinutes}
          onChange={(e) => void window.settingsApi.updateSettings({ chatIntervalMinutes: Number(e.currentTarget.value) })}
          fieldClassName={styles.intervalSelect}
        >
          {CHAT_INTERVAL_OPTIONS.map((m) => (
            <option key={m} value={m}>
              {m === 0 ? 'Tắt' : `Khoảng ${m} phút một lần`}
            </option>
          ))}
        </Select>
      </Card>
    </Page>
  )
}

function BubbleStyleCard({ style, onPreview }: { style: BubbleStyle; onPreview(): void }): React.JSX.Element {
  const save = (patch: Partial<BubbleStyle>): void => {
    void window.settingsApi.updateSettings({ bubble: patch })
  }
  const [fontSize, setFontSize] = useDraft(style.fontSize, (v) => save({ fontSize: v }))
  const [duration, setDuration] = useDraft(style.durationSeconds, (v) => save({ durationSeconds: v }))
  const [typing, setTyping] = useDraft(style.typingSpeed, (v) => save({ typingSpeed: v }))
  const [textColor, setTextColor] = useDraft(style.textColor, (v) => save({ textColor: v }))
  const [background, setBackground] = useDraft(style.backgroundColor, (v) => save({ backgroundColor: v }))

  return (
    <Card
      title="Bong bóng thoại"
      description="Kiểu chữ, màu sắc và tốc độ của bong bóng nhân vật nói."
      icon={<MessageSquareQuote size={20} />}
      actions={
        <Button size="sm" icon={<Sparkles size={16} aria-hidden="true" />} onClick={onPreview}>
          Xem thử trên màn hình
        </Button>
      }
    >
      <div className={styles.bubbleEditor}>
        <div className={styles.controls}>
          <Select label="Font chữ" value={style.fontFamily} onChange={(e) => save({ fontFamily: e.currentTarget.value })}>
            {BUBBLE_FONTS.map((f) => (
              <option key={f} value={f} style={{ fontFamily: f }}>
                {f}
              </option>
            ))}
          </Select>

          <Slider label="Cỡ chữ" value={fontSize} min={BUBBLE_FONT_SIZE_MIN} max={BUBBLE_FONT_SIZE_MAX} unit="px" onChange={setFontSize} />

          <div className={styles.colors}>
            <ColorField label="Màu chữ" value={textColor} onChange={setTextColor} />
            <ColorField label="Màu nền" value={background} onChange={setBackground} />
          </div>

          <Slider
            label="Thời gian hiện sau khi nói xong"
            value={duration}
            min={BUBBLE_DURATION_MIN}
            max={BUBBLE_DURATION_MAX}
            unit="giây"
            onChange={setDuration}
          />

          <Slider
            label="Tốc độ gõ chữ"
            value={typing}
            min={0}
            max={TYPING_SPEED_MAX}
            step={5}
            unit="ký tự/giây"
            hint={typing === 0 ? 'Đang để 0: hiện ngay toàn bộ câu.' : undefined}
            onChange={setTyping}
          />
        </div>

        <BubblePreview
          text={PREVIEW_TEXT}
          fontFamily={style.fontFamily}
          fontSize={fontSize}
          textColor={textColor}
          backgroundColor={background}
        />
      </div>
    </Card>
  )
}
