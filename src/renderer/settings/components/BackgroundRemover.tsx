// Hộp thoại "Bỏ nền": cắt nền ảnh nhân vật ngay trong app (offline), xem trước trước/sau rồi lưu thành PNG trong suốt.
import { Eraser } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { characterAssetUrl } from '../../../shared/constants'
import {
  DEFAULT_REMOVE_BACKGROUND,
  estimateBackground,
  removeBackground,
  type RemoveBackgroundOptions,
  type Rgb
} from '../../../shared/removeBackground'
import type { CharacterProfile } from '../../../shared/types'
import styles from './BackgroundRemover.module.css'
import checker from './checker.module.css'
import { Button, Modal, Slider, Switch, cx, useToast } from './ui'

/** Cạnh dài của ảnh xem trước (px): xử lý nhanh khi kéo thanh trượt; ảnh thật xử lý đủ độ phân giải khi lưu. */
const PREVIEW_MAX = 320

interface Source {
  image: HTMLImageElement
  background: Rgb | null
}

/** URL ảnh gốc lúc import (bỏ nền luôn tính lại từ ảnh gốc, không chồng lên bản đã cắt). */
export function originalImageUrl(character: CharacterProfile): string {
  return characterAssetUrl(character.id, character.originalImageFile ?? character.imageFile)
}

export function isGif(character: CharacterProfile): boolean {
  return (character.originalImageFile ?? character.imageFile).toLowerCase().endsWith('.gif')
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Không tải được ảnh'))
    img.src = url
  })
}

function pixels(image: HTMLImageElement, width: number, height: number): ImageData {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Không tạo được canvas')
  ctx.drawImage(image, 0, 0, width, height)
  return ctx.getImageData(0, 0, width, height)
}

/** Ảnh hiện tại của nhân vật còn nền không (lấy mẫu nhỏ 64px nên rất nhẹ). */
export function useHasBackground(character: CharacterProfile): boolean {
  const [has, setHas] = useState(false)
  const url = characterAssetUrl(character.id, character.imageFile)
  useEffect(() => {
    let alive = true
    setHas(false)
    if (isGif(character)) return
    loadImage(url)
      .then((img) => {
        const scale = Math.min(1, 64 / Math.max(img.naturalWidth, img.naturalHeight))
        const w = Math.max(1, Math.round(img.naturalWidth * scale))
        const h = Math.max(1, Math.round(img.naturalHeight * scale))
        const data = pixels(img, w, h)
        if (alive) setHas(estimateBackground(data.data, w, h) !== null)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [url, character])
  return has
}

interface Props {
  character: CharacterProfile
  open: boolean
  onClose(): void
}

export function BackgroundRemover({ character, open, onClose }: Props): React.JSX.Element {
  const toast = useToast()
  const [source, setSource] = useState<Source | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [options, setOptions] = useState<RemoveBackgroundOptions>(DEFAULT_REMOVE_BACKGROUND)
  const [saving, setSaving] = useState(false)
  const previewRef = useRef<HTMLCanvasElement>(null)
  const url = originalImageUrl(character)

  useEffect(() => {
    if (!open) return
    let alive = true
    setSource(null)
    setLoadError(false)
    loadImage(url)
      .then((image) => {
        const full = pixels(image, image.naturalWidth, image.naturalHeight)
        if (alive) setSource({ image, background: estimateBackground(full.data, full.width, full.height) })
      })
      .catch(() => {
        if (alive) setLoadError(true)
      })
    return () => {
      alive = false
    }
  }, [open, url])

  const scale = source ? Math.min(1, PREVIEW_MAX / Math.max(source.image.naturalWidth, source.image.naturalHeight)) : 1
  const previewW = source ? Math.max(1, Math.round(source.image.naturalWidth * scale)) : 0
  const previewH = source ? Math.max(1, Math.round(source.image.naturalHeight * scale)) : 0

  // Vẽ lại ảnh "sau" mỗi khi đổi tuỳ chọn (gộp theo khung hình để kéo thanh trượt mượt).
  useEffect(() => {
    const canvas = previewRef.current
    if (!source || !canvas) return
    const frame = requestAnimationFrame(() => {
      const data = pixels(source.image, previewW, previewH)
      removeBackground(data.data, previewW, previewH, options, source.background)
      canvas.width = previewW
      canvas.height = previewH
      canvas.getContext('2d')?.putImageData(data, 0, 0)
    })
    return () => cancelAnimationFrame(frame)
  }, [source, options, previewW, previewH])

  async function apply(): Promise<void> {
    if (!source) return
    setSaving(true)
    try {
      const { naturalWidth: w, naturalHeight: h } = source.image
      const data = pixels(source.image, w, h)
      removeBackground(data.data, w, h, options, source.background)
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      canvas.getContext('2d')?.putImageData(data, 0, 0)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('Không mã hoá được PNG')
      const result = await window.settingsApi.saveProcessedImage(character.id, new Uint8Array(await blob.arrayBuffer()))
      if (result.ok) {
        toast.show('Đã bỏ nền. Ảnh gốc vẫn được giữ để khôi phục.', 'success')
        onClose()
      } else {
        toast.show(result.error, 'danger')
      }
    } catch {
      toast.show('Bỏ nền thất bại. Thử lại với ngưỡng khác.', 'danger')
    } finally {
      setSaving(false)
    }
  }

  const update = (patch: Partial<RemoveBackgroundOptions>): void => setOptions((current) => ({ ...current, ...patch }))
  const noBackground = source !== null && source.background === null

  return (
    <Modal
      open={open}
      size="lg"
      title="Bỏ nền ảnh nhân vật"
      onClose={onClose}
      actions={
        <>
          <Button onClick={onClose}>Huỷ</Button>
          <Button
            variant="primary"
            icon={<Eraser size={18} aria-hidden="true" />}
            disabled={!source || noBackground || saving}
            onClick={() => void apply()}
          >
            {saving ? 'Đang lưu…' : 'Áp dụng'}
          </Button>
        </>
      }
    >
      <div className={styles.body}>
        <div className={styles.compare}>
          <figure className={styles.figure}>
            <div className={cx(styles.frame, checker.checker)}>
              {source && <img src={url} alt="Ảnh gốc" width={previewW} height={previewH} className={styles.image} />}
            </div>
            <figcaption>Trước</figcaption>
          </figure>
          <figure className={styles.figure}>
            <div className={cx(styles.frame, checker.checker)}>
              {source && (
                <canvas ref={previewRef} className={styles.image} aria-label="Ảnh sau khi bỏ nền" />
              )}
              {!source && !loadError && <span className={styles.status}>Đang tải ảnh…</span>}
              {loadError && <span className={styles.status}>Không tải được ảnh.</span>}
            </div>
            <figcaption>Sau</figcaption>
          </figure>
        </div>

        {noBackground ? (
          <p className={styles.note}>Viền ảnh đã trong suốt, không có nền để bỏ.</p>
        ) : (
          <div className={styles.controls}>
            {source?.background && (
              <p className={styles.detected}>
                <span
                  className={styles.swatch}
                  style={{ background: `rgb(${source.background.r} ${source.background.g} ${source.background.b})` }}
                  aria-hidden="true"
                />
                Màu nền nhận ra từ viền ảnh
              </p>
            )}
            <Slider
              label="Độ nhạy"
              value={options.tolerance}
              min={0}
              max={100}
              hint="Tăng nếu còn sót viền nền; giảm nếu bị ăn mất một phần nhân vật."
              onChange={(tolerance) => update({ tolerance })}
            />
            <Switch
              checked={options.mode === 'global'}
              onChange={(global) => update({ mode: global ? 'global' : 'connected' })}
              label="Xoá cả khoảng nền bị bao kín"
              description="Ví dụ khoảng trống giữa tay và thân, hoặc giữa các khung sprite sheet. Tắt nếu nhân vật có chi tiết trùng màu nền."
            />
            <Switch
              checked={options.feather}
              onChange={(feather) => update({ feather })}
              label="Làm mịn viền"
              description="Viền nhân vật mờ dần thay vì cắt răng cưa."
            />
          </div>
        )}
      </div>
    </Modal>
  )
}
