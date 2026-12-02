import { useEffect, useState } from 'react'
import {
  BUBBLE_DURATION_MAX,
  BUBBLE_DURATION_MIN,
  BUBBLE_FONTS,
  BUBBLE_FONT_SIZE_MAX,
  BUBBLE_FONT_SIZE_MIN,
  CHAT_INTERVAL_OPTIONS,
  DIALOGUE_GROUP_LABELS,
  DIALOGUE_MAX_LINES,
  TYPING_SPEED_MAX
} from '../../../shared/constants'
import type { AppConfig, BubbleStyle, CharacterProfile, DialogueGroup } from '../../../shared/types'
import { Notice } from '../components/Notice'
import { useDraft } from '../useDraft'

const GROUPS = Object.keys(DIALOGUE_GROUP_LABELS) as DialogueGroup[]
const PREVIEW_TEXT = 'Xin chào! Mình nói được tiếng Việt có dấu: ắ ằ ẳ ẵ ặ, ơ ư đ.'

const GROUP_HINTS: Record<DialogueGroup, string> = {
  idle: 'Nói ngẫu nhiên theo chu kỳ khi đang rảnh.',
  click: 'Nói khi bạn click vào nhân vật.',
  drag: 'Nói khi bạn nhấc nhân vật lên.',
  morning: 'Nói một lần mỗi sáng (5:00–11:00) khi bạn bắt đầu dùng máy.'
}

function toLines(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
}

export function DialoguePage({ config }: { config: AppConfig }): React.JSX.Element {
  const [characterId, setCharacterId] = useState<string | null>(config.shownCharacterIds[0] ?? null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!characterId || !config.characters.some((c) => c.id === characterId)) {
      setCharacterId(config.shownCharacterIds[0] ?? config.characters[0]?.id ?? null)
    }
  }, [config, characterId])

  const character = config.characters.find((c) => c.id === characterId) ?? null

  async function preview(text: string): Promise<void> {
    const ok = await window.settingsApi.previewSpeech({ text })
    setNotice(ok ? null : 'Không có nhân vật nào đang hiện để nói thử. Bật "Hiện nhân vật" trong Cài đặt chung.')
  }

  return (
    <>
      <header className="page-header">
        <h2>Lời thoại & bong bóng</h2>
        <p className="muted">Mỗi dòng là một câu. Nhân vật chọn ngẫu nhiên một câu trong nhóm tương ứng.</p>
      </header>
      {notice && <Notice message={notice} tone="info" onClose={() => setNotice(null)} />}

      <section className="card stack" aria-labelledby="dialogue-title">
        <div className="card-header">
          <h3 id="dialogue-title">Câu nói</h3>
          {config.characters.length > 1 && (
            <label className="inline-field">
              <span>Nhân vật</span>
              <select value={characterId ?? ''} onChange={(e) => setCharacterId(e.currentTarget.value)}>
                {config.characters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {character ? (
          <div className="dialogue-grid">
            {GROUPS.map((group) => (
              <DialogueGroupEditor
                key={`${character.id}-${group}`}
                character={character}
                group={group}
                onPreview={(text) => void preview(text)}
              />
            ))}
          </div>
        ) : (
          <p className="muted">Chưa có nhân vật.</p>
        )}
      </section>

      <BubbleStyleCard style={config.settings.bubble} onPreview={() => void preview(PREVIEW_TEXT)} />

      <section className="card stack" aria-labelledby="chatter-title">
        <h3 id="chatter-title">Tự nói chuyện</h3>
        <label className="field">
          <span className="field-label-text">Nói một câu ngẫu nhiên khi rảnh</span>
          <select
            value={config.settings.chatIntervalMinutes}
            onChange={(e) => void window.settingsApi.updateSettings({ chatIntervalMinutes: Number(e.currentTarget.value) })}
          >
            {CHAT_INTERVAL_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m === 0 ? 'Tắt' : `Khoảng ${m} phút một lần`}
              </option>
            ))}
          </select>
        </label>
      </section>
    </>
  )
}

interface GroupProps {
  character: CharacterProfile
  group: DialogueGroup
  onPreview(text: string): void
}

function DialogueGroupEditor({ character, group, onPreview }: GroupProps): React.JSX.Element {
  const saved = character.dialogue[group].join('\n')
  const [draft, setDraft] = useDraft(saved, (text) => {
    void window.settingsApi.updateCharacter(character.id, {
      dialogue: { [group]: toLines(text) }
    })
  }, 800)
  const lines = toLines(draft)
  const id = `dialogue-${group}`

  function previewRandom(): void {
    const line = lines[Math.floor(Math.random() * lines.length)]
    if (line) onPreview(line)
  }

  return (
    <div className="dialogue-group">
      <div className="field-label">
        <label htmlFor={id}>{DIALOGUE_GROUP_LABELS[group]}</label>
        <span className="muted">
          {lines.length}/{DIALOGUE_MAX_LINES} câu
        </span>
      </div>
      <textarea
        id={id}
        rows={5}
        value={draft}
        spellCheck={false}
        placeholder="Mỗi dòng một câu…"
        onChange={(e) => setDraft(e.currentTarget.value)}
      />
      <div className="row-between">
        <span className="muted small">{GROUP_HINTS[group]}</span>
        <button type="button" className="button small ghost" disabled={lines.length === 0} onClick={previewRandom}>
          Thử nói
        </button>
      </div>
    </div>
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
    <section className="card stack" aria-labelledby="bubble-title">
      <div className="card-header">
        <h3 id="bubble-title">Bong bóng thoại</h3>
        <button type="button" className="button small" onClick={onPreview}>
          Xem thử trên màn hình
        </button>
      </div>

      <div className="bubble-editor">
        <div className="form-grid">
          <label className="field">
            <span className="field-label-text">Font chữ</span>
            <select value={style.fontFamily} onChange={(e) => save({ fontFamily: e.currentTarget.value })}>
              {BUBBLE_FONTS.map((f) => (
                <option key={f} value={f} style={{ fontFamily: f }}>
                  {f}
                </option>
              ))}
            </select>
          </label>

          <div className="field">
            <div className="field-label">
              <label htmlFor="bubble-size">Cỡ chữ</label>
              <output htmlFor="bubble-size" className="value">
                {fontSize}px
              </output>
            </div>
            <input
              id="bubble-size"
              className="full-width"
              type="range"
              min={BUBBLE_FONT_SIZE_MIN}
              max={BUBBLE_FONT_SIZE_MAX}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.currentTarget.value))}
            />
          </div>

          <div className="color-row">
            <label className="color-field">
              <input type="color" value={textColor} onChange={(e) => setTextColor(e.currentTarget.value)} />
              <span>Màu chữ</span>
            </label>
            <label className="color-field">
              <input type="color" value={background} onChange={(e) => setBackground(e.currentTarget.value)} />
              <span>Màu nền</span>
            </label>
          </div>

          <div className="field">
            <div className="field-label">
              <label htmlFor="bubble-duration">Thời gian hiện sau khi nói xong</label>
              <output htmlFor="bubble-duration" className="value">
                {duration} giây
              </output>
            </div>
            <input
              id="bubble-duration"
              className="full-width"
              type="range"
              min={BUBBLE_DURATION_MIN}
              max={BUBBLE_DURATION_MAX}
              value={duration}
              onChange={(e) => setDuration(Number(e.currentTarget.value))}
            />
          </div>

          <div className="field">
            <div className="field-label">
              <label htmlFor="bubble-typing">Tốc độ gõ chữ</label>
              <output htmlFor="bubble-typing" className="value">
                {typing === 0 ? 'Hiện ngay' : `${typing} ký tự/giây`}
              </output>
            </div>
            <input
              id="bubble-typing"
              className="full-width"
              type="range"
              min={0}
              max={TYPING_SPEED_MAX}
              step={5}
              value={typing}
              onChange={(e) => setTyping(Number(e.currentTarget.value))}
            />
          </div>
        </div>

        <div className="bubble-preview checker" aria-label="Xem trước bong bóng">
          <div
            className="bubble-sample"
            style={{
              fontFamily: `"${style.fontFamily}", "Segoe UI", sans-serif`,
              fontSize,
              color: textColor,
              background
            }}
          >
            {PREVIEW_TEXT}
          </div>
        </div>
      </div>
    </section>
  )
}
