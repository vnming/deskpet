import { Eraser, FlipHorizontal2, RotateCcw, Star, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MAX_SHOWN_CHARACTERS } from '../../../shared/constants'
import { frameSize } from '../../../shared/sprite'
import type { CharacterPatch, CharacterProfile } from '../../../shared/types'
import { AnchorGrid } from './AnchorGrid'
import { BackgroundRemover, isGif, useHasBackground } from './BackgroundRemover'
import { AnimationSettings } from './AnimationSettings'
import checker from './checker.module.css'
import styles from './CharacterDetail.module.css'
import { SizeSlider } from './SizeSlider'
import { SpritePreview } from './SpritePreview'
import { Button, Card, ConfirmDialog, Switch, Tag, TextInput, Toast, cx, useToast } from './ui'

/** Cạnh ngắn của vùng nội dung (không gồm padding) của phần tử, cập nhật khi đổi cỡ. */
function useContentSize(ref: React.RefObject<HTMLElement | null>): number {
  const [size, setSize] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize(Math.floor(Math.min(entry.contentRect.width, entry.contentRect.height)))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return size
}

interface Props {
  character: CharacterProfile
  /** Đang hiện trên màn hình. */
  isShown: boolean
  /** Là nhân vật chính (đầu danh sách: nhận nhắc việc, chào buổi sáng). */
  isPrimary: boolean
  /** Còn hiện thêm được nhân vật không (chưa đủ số lượng tối đa). */
  canShowMore: boolean
  petVisible: boolean
}

export function CharacterDetail({ character, isShown, isPrimary, canShowMore, petVisible }: Props): React.JSX.Element {
  const toast = useToast()
  const [name, setName] = useState(character.name)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const previewRef = useRef<HTMLDivElement>(null)
  const [removingBg, setRemovingBg] = useState(false)
  const hasBackground = useHasBackground(character)
  const gif = isGif(character)
  const box = useContentSize(previewRef)

  async function update(patch: CharacterPatch): Promise<void> {
    try {
      await window.settingsApi.updateCharacter(character.id, patch)
    } catch {
      toast.show('Không lưu được thay đổi.', 'danger')
    }
  }

  async function setShown(shown: boolean): Promise<void> {
    try {
      const ok = await window.settingsApi.setShown(character.id, shown)
      if (!ok) toast.show(`Chỉ hiện được tối đa ${MAX_SHOWN_CHARACTERS} nhân vật cùng lúc.`, 'warning')
    } catch {
      toast.show('Không đổi được trạng thái hiện.', 'danger')
    }
  }

  function commitName(): void {
    const trimmed = name.trim()
    if (!trimmed) setName(character.name)
    else if (trimmed !== character.name) void update({ name: trimmed })
  }

  async function restoreOriginal(): Promise<void> {
    const result = await window.settingsApi.restoreOriginalImage(character.id)
    toast.show(result.ok ? 'Đã khôi phục ảnh gốc.' : result.error, result.ok ? 'success' : 'danger')
  }

  async function remove(): Promise<void> {
    setConfirmRemove(false)
    try {
      await window.settingsApi.removeCharacter(character.id)
    } catch {
      toast.show('Không xoá được nhân vật.', 'danger')
    }
  }

  // Khung xem trước: hiển thị đúng kích thước thật, thu nhỏ nếu không vừa khung.
  const frame = frameSize(character)
  const realW = frame.width * character.scale
  const realH = frame.height * character.scale
  const fit = box > 0 ? Math.min(1, box / Math.max(realW, realH)) : 0

  return (
    <Card className={styles.card}>
      <div className={styles.detail}>
        <div className={styles.layout}>
          <div ref={previewRef} className={cx(styles.preview, checker.checker)}>
            {fit > 0 && (
              <SpritePreview
                character={character}
                width={Math.max(1, Math.round(realW * fit))}
                height={Math.max(1, Math.round(realH * fit))}
                label={`Ảnh nhân vật ${character.name}`}
                anchor={character.anchor}
              />
            )}
            {fit > 0 && fit < 1 && (
              <span className={styles.previewNote} title="Xem trước đang được thu nhỏ cho vừa khung">
                {Math.round(fit * 100)}%
              </span>
            )}
          </div>

          <div className={styles.form}>
            <div className={styles.heading}>
              <div className={styles.titleRow}>
                <h3 className={styles.title}>{character.name}</h3>
                {isPrimary && (
                  <Tag tone="primary" icon={<Star size={12} aria-hidden="true" />}>
                    Nhân vật chính
                  </Tag>
                )}
              </div>
              <span className={styles.meta}>
                Ảnh gốc {character.naturalWidth}×{character.naturalHeight} px
                {character.sheet &&
                  ` · khung ${Math.round(frame.width)}×${Math.round(frame.height)} px × ${character.sheet.frameCount}`}
              </span>
            </div>

            <TextInput
              label="Tên"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.currentTarget.value)}
              onBlur={commitName}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
            />

            <div className={styles.group}>
              <span className={styles.groupLabel}>Nền ảnh</span>
              {hasBackground && !character.originalImageFile && (
                <Toast tone="info" message="Ảnh này còn nền. Bấm “Bỏ nền” để cắt nền thành PNG trong suốt." />
              )}
              <div className={styles.buttonRow}>
                <Button
                  size="sm"
                  variant={hasBackground && !character.originalImageFile ? 'primary' : 'secondary'}
                  icon={<Eraser size={16} aria-hidden="true" />}
                  disabled={gif}
                  onClick={() => setRemovingBg(true)}
                >
                  {character.originalImageFile ? 'Bỏ nền lại' : 'Bỏ nền'}
                </Button>
                {character.originalImageFile && (
                  <Button size="sm" icon={<RotateCcw size={16} aria-hidden="true" />} onClick={() => void restoreOriginal()}>
                    Khôi phục ảnh gốc
                  </Button>
                )}
              </div>
              {gif && <span className={styles.hint}>Ảnh GIF động chưa hỗ trợ bỏ nền.</span>}
            </div>

            <SizeSlider character={character} onCommit={(scale) => void update({ scale })} />

            <div className={styles.group}>
              <span className={styles.groupLabel}>Hướng</span>
              <Button
                variant="secondary"
                size="sm"
                icon={<FlipHorizontal2 size={16} aria-hidden="true" />}
                pressed={character.flipped}
                onClick={() => void update({ flipped: !character.flipped })}
              >
                Lật ngang
              </Button>
              <span className={styles.hint}>Bật nếu nhân vật đi giật lùi (ảnh gốc nhìn sang trái).</span>
            </div>

            <div className={styles.group}>
              <span className={styles.groupLabel}>Điểm neo</span>
              <AnchorGrid anchor={character.anchor} onChange={(anchor) => void update({ anchor })} />
            </div>

            <AnimationSettings character={character} onChange={(sheet) => void update({ sheet })} />

            <Switch
              checked={isShown}
              disabled={!isShown && !canShowMore}
              onChange={(shown) => void setShown(shown)}
              label="Hiện trên màn hình"
              description={
                !isShown && !canShowMore
                  ? `Đã hiện đủ ${MAX_SHOWN_CHARACTERS} nhân vật. Ẩn bớt một nhân vật khác trước.`
                  : 'Có thể hiện nhiều nhân vật cùng lúc.'
              }
            />

            {isShown && !petVisible && (
              <p className={styles.hint}>Đang ẩn tất cả nhân vật. Bật “Hiện nhân vật” trong tab Hành vi để xem trực tiếp.</p>
            )}
            {!isShown && <p className={styles.hint}>Thay đổi chỉ hiện trực tiếp trên màn hình khi nhân vật đang hiện.</p>}

            <div className={styles.actions}>
              {!isPrimary && (
                <Button
                  title="Nhân vật chính nhận nhắc việc và chào buổi sáng"
                  icon={<Star size={16} aria-hidden="true" />}
                  onClick={() =>
                    void window.settingsApi
                      .makePrimary(character.id)
                      .catch(() => toast.show('Không đổi được nhân vật chính.', 'danger'))
                  }
                >
                  Đặt làm nhân vật chính
                </Button>
              )}
              <Button variant="danger" icon={<Trash2 size={16} aria-hidden="true" />} onClick={() => setConfirmRemove(true)}>
                Xoá
              </Button>
            </div>
          </div>
        </div>
      </div>

      {removingBg && <BackgroundRemover character={character} open onClose={() => setRemovingBg(false)} />}

      <ConfirmDialog
        open={confirmRemove}
        title="Xoá nhân vật?"
        message={`Xoá nhân vật "${character.name}"? Ảnh đã import cũng sẽ bị xoá.`}
        confirmLabel="Xoá"
        tone="danger"
        onConfirm={() => void remove()}
        onCancel={() => setConfirmRemove(false)}
      />
    </Card>
  )
}
