// Hộp thoại "Bỏ nền": cắt nền ảnh nhân vật ngay trong app (offline), xem trước trước/sau rồi lưu thành PNG trong suốt.
// GIF động: tách từng khung bằng ImageDecoder (WebCodecs của Chromium), cắt nền từng khung theo cùng một màu nền,
// rồi ghép lại thành APNG (PNG động, giữ được viền mịn mà GIF không có).
import { Eraser } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { encodeApng, type ApngFrame } from '../../../shared/apng'
import { characterAssetUrl } from '../../../shared/constants'
import {
  DEFAULT_REMOVE_BACKGROUND,
  estimateBackground,
  removeBackground,
  type RemoveBackgroundOptions,
  type Rgb
} from '../../../shared/removeBackground'
import { isAnimatedSource } from '../../../shared/sprite'
import type { CharacterProfile } from '../../../shared/types'
import styles from './BackgroundRemover.module.css'
import checker from './checker.module.css'
import { Button, Modal, Slider, Switch, Tag, cx, useToast } from './ui'

/** Cạnh dài của ảnh xem trước (px): xử lý nhanh khi kéo thanh trượt; ảnh thật xử lý đủ độ phân giải khi lưu. */
const PREVIEW_MAX = 320
/** Giới hạn để không ngốn bộ nhớ: số khung và tổng số điểm ảnh của mọi khung GIF. */
const GIF_MAX_FRAMES = 300
const GIF_MAX_TOTAL_PIXELS = 120_000_000

interface Source {
  width: number
  height: number
  /** Khung đầu (dùng để xem trước). */
  first: CanvasImageSource
  /** Mọi khung đã giải mã (chỉ có với GIF). */
  frames: { data: ImageData; delayMs: number }[] | null
  background: Rgb | null
}

/** URL ảnh gốc lúc import (bỏ nền luôn tính lại từ ảnh gốc, không chồng lên bản đã cắt). */
export function originalImageUrl(character: CharacterProfile): string {
  return characterAssetUrl(character.id, character.originalImageFile ?? character.imageFile)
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

function context(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Không tạo được canvas')
  return ctx
}

function pixels(image: CanvasImageSource, width: number, height: number): ImageData {
  const ctx = context(width, height)
  ctx.drawImage(image, 0, 0, width, height)
  return ctx.getImageData(0, 0, width, height)
}

async function loadStatic(url: string): Promise<Source> {
  const image = await loadImage(url)
  const full = pixels(image, image.naturalWidth, image.naturalHeight)
  return {
    width: image.naturalWidth,
    height: image.naturalHeight,
    first: image,
    frames: null,
    background: estimateBackground(full.data, full.width, full.height)
  }
}

async function loadGif(url: string): Promise<Source> {
  if (typeof ImageDecoder === 'undefined') throw new Error('Trình duyệt không hỗ trợ giải mã GIF')
  const bytes = await (await fetch(url)).arrayBuffer()
  const decoder = new ImageDecoder({ data: bytes, type: 'image/gif' })
  try {
    await decoder.tracks.ready
    const track = decoder.tracks.selectedTrack
    const count = track?.frameCount ?? 1
    const frames: { data: ImageData; delayMs: number }[] = []
    for (let i = 0; i < count; i++) {
      const { image } = await decoder.decode({ frameIndex: i })
      try {
        const width = image.displayWidth
        const height = image.displayHeight
        if (i === 0 && (count > GIF_MAX_FRAMES || width * height * count > GIF_MAX_TOTAL_PIXELS)) {
          throw new TooLargeError()
        }
        frames.push({ data: pixels(image, width, height), delayMs: (image.duration ?? 100_000) / 1000 })
      } finally {
        image.close()
      }
    }
    const first = frames[0]
    if (!first) throw new Error('GIF không có khung hình')
    const firstCtx = context(first.data.width, first.data.height)
    firstCtx.putImageData(first.data, 0, 0)
    return {
      width: first.data.width,
      height: first.data.height,
      first: firstCtx.canvas,
      frames,
      background: estimateBackground(first.data.data, first.data.width, first.data.height)
    }
  } finally {
    decoder.close()
  }
}

class TooLargeError extends Error {}

/** Nén zlib cho PNG bằng CompressionStream có sẵn trong Chromium. */
async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function encodeStatic(data: ImageData): Promise<Uint8Array> {
  const ctx = context(data.width, data.height)
  ctx.putImageData(data, 0, 0)
  const blob = await new Promise<Blob | null>((resolve) => ctx.canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Không mã hoá được PNG')
  return new Uint8Array(await blob.arrayBuffer())
}

/** Ảnh hiện tại của nhân vật còn nền không (lấy mẫu nhỏ 64px nên rất nhẹ; GIF xét khung đầu). */
export function useHasBackground(character: CharacterProfile): boolean {
  const [has, setHas] = useState(false)
  const url = characterAssetUrl(character.id, character.imageFile)
  useEffect(() => {
    let alive = true
    setHas(false)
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
  }, [url])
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
  const [loadError, setLoadError] = useState<string | null>(null)
  const [options, setOptions] = useState<RemoveBackgroundOptions>(DEFAULT_REMOVE_BACKGROUND)
  const [progress, setProgress] = useState<string | null>(null)
  const previewRef = useRef<HTMLCanvasElement>(null)
  const url = originalImageUrl(character)
  const animated = isAnimatedSource(character)

  useEffect(() => {
    if (!open) return
    let alive = true
    setSource(null)
    setLoadError(null)
    ;(animated ? loadGif(url) : loadStatic(url))
      .then((loaded) => {
        if (alive) setSource(loaded)
      })
      .catch((err: unknown) => {
        if (!alive) return
        setLoadError(
          err instanceof TooLargeError
            ? `GIF quá lớn để bỏ nền (tối đa ${GIF_MAX_FRAMES} khung).`
            : 'Không tải được ảnh.'
        )
      })
    return () => {
      alive = false
    }
  }, [open, url, animated])

  const scale = source ? Math.min(1, PREVIEW_MAX / Math.max(source.width, source.height)) : 1
  const previewW = source ? Math.max(1, Math.round(source.width * scale)) : 0
  const previewH = source ? Math.max(1, Math.round(source.height * scale)) : 0

  // Vẽ lại ảnh "sau" (khung đầu) mỗi khi đổi tuỳ chọn, gộp theo khung hình để kéo thanh trượt mượt.
  useEffect(() => {
    const canvas = previewRef.current
    if (!source || !canvas) return
    const frame = requestAnimationFrame(() => {
      const data = pixels(source.first, previewW, previewH)
      removeBackground(data.data, previewW, previewH, options, source.background)
      canvas.width = previewW
      canvas.height = previewH
      canvas.getContext('2d')?.putImageData(data, 0, 0)
    })
    return () => cancelAnimationFrame(frame)
  }, [source, options, previewW, previewH])

  async function encode(loaded: Source): Promise<Uint8Array> {
    if (!loaded.frames) {
      const data = pixels(loaded.first, loaded.width, loaded.height)
      removeBackground(data.data, loaded.width, loaded.height, options, loaded.background)
      return encodeStatic(data)
    }
    const out: ApngFrame[] = []
    for (const [index, frame] of loaded.frames.entries()) {
      setProgress(`Đang xử lý khung ${index + 1}/${loaded.frames.length}…`)
      // Nhường luồng giao diện giữa các khung để thanh tiến độ cập nhật.
      await new Promise((resolve) => setTimeout(resolve, 0))
      const rgba = new Uint8ClampedArray(frame.data.data)
      removeBackground(rgba, loaded.width, loaded.height, options, loaded.background)
      out.push({ rgba, delayMs: frame.delayMs })
    }
    setProgress('Đang ghép ảnh động…')
    return encodeApng(loaded.width, loaded.height, out, deflate)
  }

  async function apply(): Promise<void> {
    if (!source) return
    setProgress('Đang xử lý…')
    try {
      const result = await window.settingsApi.saveProcessedImage(character.id, await encode(source))
      if (result.ok) {
        toast.show('Đã bỏ nền. Ảnh gốc vẫn được giữ để khôi phục.', 'success')
        onClose()
      } else {
        toast.show(result.error, 'danger')
      }
    } catch {
      toast.show('Bỏ nền thất bại. Thử lại với ngưỡng khác.', 'danger')
    } finally {
      setProgress(null)
    }
  }

  const update = (patch: Partial<RemoveBackgroundOptions>): void => setOptions((current) => ({ ...current, ...patch }))
  const noBackground = source !== null && source.background === null
  const busy = progress !== null

  return (
    <Modal
      open={open}
      size="lg"
      title="Bỏ nền ảnh nhân vật"
      onClose={() => {
        if (!busy) onClose()
      }}
      actions={
        <>
          {progress && (
            <span className={styles.progress} role="status">
              {progress}
            </span>
          )}
          <Button onClick={onClose} disabled={busy}>
            Huỷ
          </Button>
          <Button
            variant="primary"
            icon={<Eraser size={18} aria-hidden="true" />}
            disabled={!source || noBackground || busy}
            onClick={() => void apply()}
          >
            {busy ? 'Đang lưu…' : 'Áp dụng'}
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
              {source && <canvas ref={previewRef} className={styles.image} aria-label="Ảnh sau khi bỏ nền" />}
              {!source && !loadError && <span className={styles.status}>{animated ? 'Đang tách khung GIF…' : 'Đang tải ảnh…'}</span>}
              {loadError && <span className={styles.status}>{loadError}</span>}
            </div>
            <figcaption>{source?.frames ? 'Sau (khung đầu)' : 'Sau'}</figcaption>
          </figure>
        </div>

        {source?.frames && (
          <p className={styles.detected}>
            <Tag tone="info">GIF {source.frames.length} khung</Tag>
            Áp dụng cho mọi khung, lưu thành ảnh động APNG có viền mịn.
          </p>
        )}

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
