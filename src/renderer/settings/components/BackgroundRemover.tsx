// Hộp thoại "Bỏ nền": cắt nền ảnh nhân vật ngay trong app (offline), xem trước trước/sau rồi lưu thành PNG trong suốt.
// GIF động: tách từng khung bằng ImageDecoder (WebCodecs của Chromium), cắt nền từng khung với cùng các màu nền,
// rồi ghép lại thành APNG (PNG động, giữ được viền mịn mà GIF không có).
import { Eraser, Pipette, RotateCcw, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { encodeApng, normalizeDelay, type ApngFrame } from '../../../shared/apng'
import { characterAssetUrl } from '../../../shared/constants'
import {
  DEFAULT_REMOVE_BACKGROUND,
  addColor,
  colorAt,
  estimateBackgrounds,
  hasBackground,
  removeBackground,
  type RemoveBackgroundOptions,
  type Rgb
} from '../../../shared/removeBackground'
import { isAnimatedSource } from '../../../shared/sprite'
import type { CharacterProfile } from '../../../shared/types'
import styles from './BackgroundRemover.module.css'
import checker from './checker.module.css'
import { Button, IconButton, Modal, Slider, Switch, Tag, cx, useToast } from './ui'

/** Cạnh dài của ảnh xem trước (px): xử lý nhanh khi kéo thanh trượt; ảnh thật xử lý đủ độ phân giải khi lưu. */
const PREVIEW_MAX = 280
/** Số khung tối đa dùng cho xem trước động (GIF dài thì lấy mẫu đều). */
const PREVIEW_MAX_FRAMES = 48
/** Giới hạn để không ngốn bộ nhớ: số khung và tổng số điểm ảnh của mọi khung GIF. */
const GIF_MAX_FRAMES = 300
const GIF_MAX_TOTAL_PIXELS = 120_000_000

type PreviewBackdrop = 'checker' | 'dark' | 'light'

interface Frame {
  data: ImageData
  delayMs: number
}

interface Source {
  width: number
  height: number
  frames: Frame[]
  /** Màu nền tự đoán từ khung đầu. */
  autoColors: Rgb[]
}

class TooLargeError extends Error {}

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

/** Thu nhỏ một khung (ImageData) cho xem trước. */
function scaled(data: ImageData, width: number, height: number): ImageData {
  if (data.width === width && data.height === height) return new ImageData(new Uint8ClampedArray(data.data), width, height)
  const src = context(data.width, data.height)
  src.putImageData(data, 0, 0)
  return pixels(src.canvas, width, height)
}

async function loadStatic(url: string): Promise<Source> {
  const image = await loadImage(url)
  const data = pixels(image, image.naturalWidth, image.naturalHeight)
  return {
    width: data.width,
    height: data.height,
    frames: [{ data, delayMs: 100 }],
    autoColors: estimateBackgrounds(data.data, data.width, data.height)
  }
}

async function loadGif(url: string): Promise<Source> {
  if (typeof ImageDecoder === 'undefined') throw new Error('Trình duyệt không hỗ trợ giải mã GIF')
  const bytes = await (await fetch(url)).arrayBuffer()
  const decoder = new ImageDecoder({ data: bytes, type: 'image/gif' })
  try {
    await decoder.tracks.ready
    const count = decoder.tracks.selectedTrack?.frameCount ?? 1
    const frames: Frame[] = []
    for (let i = 0; i < count; i++) {
      const { image } = await decoder.decode({ frameIndex: i })
      try {
        const width = image.displayWidth
        const height = image.displayHeight
        if (count > GIF_MAX_FRAMES || width * height * count > GIF_MAX_TOTAL_PIXELS) throw new TooLargeError()
        frames.push({ data: pixels(image, width, height), delayMs: (image.duration ?? 100_000) / 1000 })
      } finally {
        image.close()
      }
    }
    const first = frames[0]
    if (!first) throw new Error('GIF không có khung hình')
    return {
      width: first.data.width,
      height: first.data.height,
      frames,
      autoColors: estimateBackgrounds(first.data.data, first.data.width, first.data.height)
    }
  } finally {
    decoder.close()
  }
}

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

const css = (c: Rgb): string => `rgb(${c.r} ${c.g} ${c.b})`
const hex = (c: Rgb): string => '#' + [c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, '0')).join('')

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
        if (alive) setHas(hasBackground(data.data, w, h))
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [url])
  return has
}

/** Vẽ chuỗi khung lên canvas, chạy lặp theo độ trễ từng khung (1 khung thì vẽ tĩnh). */
function useAnimatedCanvas(ref: React.RefObject<HTMLCanvasElement | null>, frames: Frame[] | null): void {
  useEffect(() => {
    const canvas = ref.current
    const first = frames?.[0]
    if (!canvas || !frames || !first) return
    canvas.width = first.data.width
    canvas.height = first.data.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let index = 0
    let timer = 0
    const draw = (): void => {
      const frame = frames[index]!
      ctx.putImageData(frame.data, 0, 0)
      if (frames.length > 1) {
        index = (index + 1) % frames.length
        timer = window.setTimeout(draw, normalizeDelay(frame.delayMs))
      }
    }
    draw()
    return () => window.clearTimeout(timer)
  }, [ref, frames])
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
  const [colors, setColors] = useState<Rgb[]>([])
  const [picking, setPicking] = useState(false)
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('checker')
  const [progress, setProgress] = useState<string | null>(null)
  const [before, setBefore] = useState<Frame[] | null>(null)
  const [after, setAfter] = useState<Frame[] | null>(null)
  const beforeRef = useRef<HTMLCanvasElement>(null)
  const afterRef = useRef<HTMLCanvasElement>(null)
  const url = originalImageUrl(character)
  const animated = isAnimatedSource(character)

  useEffect(() => {
    if (!open) return
    let alive = true
    setSource(null)
    setLoadError(null)
    ;(animated ? loadGif(url) : loadStatic(url))
      .then((loaded) => {
        if (!alive) return
        setSource(loaded)
        setColors(loaded.autoColors)
      })
      .catch((err: unknown) => {
        if (!alive) return
        setLoadError(err instanceof TooLargeError ? `GIF quá lớn để bỏ nền (tối đa ${GIF_MAX_FRAMES} khung).` : 'Không tải được ảnh.')
      })
    return () => {
      alive = false
    }
  }, [open, url, animated])

  const scale = source ? Math.min(1, PREVIEW_MAX / Math.max(source.width, source.height)) : 1
  const previewW = source ? Math.max(1, Math.round(source.width * scale)) : 0
  const previewH = source ? Math.max(1, Math.round(source.height * scale)) : 0

  // Khung xem trước đã thu nhỏ (lấy mẫu đều nếu GIF dài), tính một lần khi tải xong.
  useEffect(() => {
    if (!source) return
    const step = Math.max(1, Math.ceil(source.frames.length / PREVIEW_MAX_FRAMES))
    const picked = source.frames.filter((_, i) => i % step === 0)
    setBefore(picked.map((f) => ({ data: scaled(f.data, previewW, previewH), delayMs: f.delayMs * step })))
  }, [source, previewW, previewH])

  // Ảnh "sau": tính lại (gộp nhịp) mỗi khi đổi tuỳ chọn hoặc màu nền.
  useEffect(() => {
    if (!before) return
    const timer = window.setTimeout(() => {
      setAfter(
        before.map((f) => {
          const data = new ImageData(new Uint8ClampedArray(f.data.data), f.data.width, f.data.height)
          removeBackground(data.data, data.width, data.height, options, colors)
          return { data, delayMs: f.delayMs }
        })
      )
    }, 60)
    return () => window.clearTimeout(timer)
  }, [before, options, colors])

  useAnimatedCanvas(beforeRef, before)
  useAnimatedCanvas(afterRef, after)

  /** Ống hút: lấy màu ở khung đầu, đúng độ phân giải gốc. */
  function pick(event: React.MouseEvent<HTMLCanvasElement>): void {
    if (!picking || !source) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - rect.left) / rect.width) * source.width
    const y = ((event.clientY - rect.top) / rect.height) * source.height
    const first = source.frames[0]!.data
    setColors((list) => addColor(list, colorAt(first.data, first.width, Math.min(source.width - 1, x), Math.min(source.height - 1, y))))
    setPicking(false)
  }

  async function encode(loaded: Source): Promise<Uint8Array> {
    const out: ApngFrame[] = []
    for (const [index, frame] of loaded.frames.entries()) {
      if (loaded.frames.length > 1) {
        setProgress(`Đang xử lý khung ${index + 1}/${loaded.frames.length}…`)
        // Nhường luồng giao diện giữa các khung để thanh tiến độ cập nhật.
        await new Promise((resolve) => setTimeout(resolve, 0))
      }
      const rgba = new Uint8ClampedArray(frame.data.data)
      removeBackground(rgba, loaded.width, loaded.height, options, colors)
      if (loaded.frames.length === 1) return encodeStatic(new ImageData(rgba, loaded.width, loaded.height))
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
      toast.show('Bỏ nền thất bại. Thử lại với độ nhạy khác.', 'danger')
    } finally {
      setProgress(null)
    }
  }

  const update = (patch: Partial<RemoveBackgroundOptions>): void => setOptions((current) => ({ ...current, ...patch }))
  const busy = progress !== null
  const multiFrame = (source?.frames.length ?? 0) > 1
  const isAuto =
    source !== null &&
    colors.length === source.autoColors.length &&
    colors.every((c, i) => hex(c) === hex(source.autoColors[i]!))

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
            disabled={!source || colors.length === 0 || busy}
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
            <div className={cx(styles.frame, checker.checker, picking && styles.picking)}>
              {before && (
                <canvas
                  ref={beforeRef}
                  className={styles.image}
                  onClick={pick}
                  aria-label={picking ? 'Bấm vào vùng nền để chọn màu' : 'Ảnh gốc'}
                />
              )}
              {!source && !loadError && <span className={styles.status}>{animated ? 'Đang tách khung GIF…' : 'Đang tải ảnh…'}</span>}
              {loadError && <span className={styles.status}>{loadError}</span>}
            </div>
            <figcaption>{picking ? 'Bấm vào vùng nền trên ảnh này' : 'Trước'}</figcaption>
          </figure>
          <figure className={styles.figure}>
            <div className={cx(styles.frame, backdrop === 'checker' && checker.checker, styles[backdrop])}>
              {after && <canvas ref={afterRef} className={styles.image} aria-label="Ảnh sau khi bỏ nền" />}
            </div>
            <figcaption className={styles.afterCaption}>
              Sau
              <span role="radiogroup" aria-label="Nền xem trước" className={styles.backdrops}>
                {(['checker', 'dark', 'light'] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    role="radio"
                    aria-checked={backdrop === b}
                    title={b === 'checker' ? 'Nền caro' : b === 'dark' ? 'Nền tối (dễ thấy quầng sáng)' : 'Nền sáng (dễ thấy quầng tối)'}
                    aria-label={b === 'checker' ? 'Nền caro' : b === 'dark' ? 'Nền tối' : 'Nền sáng'}
                    className={cx(styles.backdropDot, styles[`dot_${b}`], backdrop === b && styles.backdropOn)}
                    onClick={() => setBackdrop(b)}
                  />
                ))}
              </span>
            </figcaption>
          </figure>
        </div>

        {multiFrame && (
          <p className={styles.detected}>
            <Tag tone="info">GIF {source!.frames.length} khung</Tag>
            Áp dụng cho mọi khung, lưu thành ảnh động APNG có viền mịn.
          </p>
        )}

        <div className={styles.controls}>
          <div className={styles.colors}>
            <span className={styles.colorsLabel}>Màu nền</span>
            {colors.length === 0 && <span className={styles.muted}>Chưa có. Viền ảnh đã trong suốt, hoặc hãy chọn bằng ống hút.</span>}
            {colors.map((c, i) => (
              <span key={hex(c)} className={styles.chip}>
                <span className={styles.swatch} style={{ background: css(c) }} aria-hidden="true" />
                {hex(c)}
                <IconButton
                  size="sm"
                  label={`Bỏ màu ${hex(c)}`}
                  icon={<X size={14} />}
                  onClick={() => setColors((list) => list.filter((_, j) => j !== i))}
                />
              </span>
            ))}
            <Button size="sm" pressed={picking} icon={<Pipette size={16} aria-hidden="true" />} disabled={!source} onClick={() => setPicking((v) => !v)}>
              {picking ? 'Đang chọn…' : 'Ống hút'}
            </Button>
            {source && !isAuto && (
              <Button size="sm" variant="ghost" icon={<RotateCcw size={16} aria-hidden="true" />} onClick={() => setColors(source.autoColors)}>
                Tự động
              </Button>
            )}
          </div>

          <Slider
            label="Độ nhạy"
            value={options.tolerance}
            min={0}
            max={100}
            hint="Tăng nếu còn sót nền; giảm nếu bị ăn mất một phần nhân vật."
            onChange={(tolerance) => update({ tolerance })}
          />
          <Slider
            label="Thu viền"
            value={options.shrink}
            min={0}
            max={3}
            unit="px"
            hint="Cắt bớt mép nhân vật để xoá quầng màu nền còn sót (như ezgif gợi ý 1–2 px)."
            onChange={(shrink) => update({ shrink })}
          />
          <div className={styles.switches}>
            <Switch
              checked={options.mode === 'global'}
              onChange={(global) => update({ mode: global ? 'global' : 'connected' })}
              label="Xoá cả khoảng nền bị bao kín"
              description="Khoảng trống giữa tay và thân, giữa các khung sprite. Tắt nếu nhân vật có chi tiết trùng màu nền."
            />
            <Switch
              checked={options.despill}
              onChange={(despill) => update({ despill })}
              label="Khử ám màu nền ở mép"
              description="Bỏ quầng sáng/tối do mép nhân vật pha màu nền cũ."
            />
            <Switch
              checked={options.feather}
              onChange={(feather) => update({ feather })}
              label="Làm mịn viền"
              description="Viền mờ dần thay vì cắt răng cưa."
            />
            <Switch
              checked={options.despeckle}
              onChange={(despeckle) => update({ despeckle })}
              label="Dọn đốm lấm tấm"
              description="Xoá các chấm nhỏ còn sót của nền (nhiễu nén, dither của GIF)."
            />
          </div>
        </div>
      </div>
    </Modal>
  )
}
