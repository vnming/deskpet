// Sinh ảnh nhân vật mặc định (PNG có nền trong suốt) và icon tray.
// Không cần thư viện ngoài: tự vẽ bằng hình học + supersampling, tự mã hoá PNG bằng zlib.
// Chạy: npm run gen:assets
import { writeFileSync, mkdirSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// ---------- Mã hoá PNG ----------
const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(typeAndData))
  return Buffer.concat([len, typeAndData, crc])
}

function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0 // filter: none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

// ---------- Hình học (toạ độ chuẩn hoá 0..1) ----------
const ellipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1

function triangle(ax, ay, bx, by, cx, cy) {
  const sign = (px, py, qx, qy, rx, ry) => (px - rx) * (qy - ry) - (qx - rx) * (py - ry)
  return (x, y) => {
    const d1 = sign(x, y, ax, ay, bx, by)
    const d2 = sign(x, y, bx, by, cx, cy)
    const d3 = sign(x, y, cx, cy, ax, ay)
    const neg = d1 < 0 || d2 < 0 || d3 < 0
    const pos = d1 > 0 || d2 > 0 || d3 > 0
    return !(neg && pos)
  }
}

const union = (...shapes) => (x, y) => shapes.some((s) => s(x, y))

const OUTLINE = [74, 46, 32, 255]
const FUR = [255, 176, 92, 255]
const BELLY = [255, 228, 186, 255]
const EAR_INNER = [255, 150, 150, 255]
const EYE = [40, 28, 24, 255]
const WHITE = [255, 255, 255, 255]
const CHEEK = [255, 120, 130, 150]
const FEET = [222, 140, 70, 255]

const o = 0.022 // độ dày viền
const body = (d) => ellipse(0.5, 0.6, 0.36 + d, 0.33 + d)
const earL = (d) => triangle(0.2 - d, 0.42, 0.3, 0.1 - d * 2, 0.47 + d, 0.33)
const earR = (d) => triangle(0.8 + d, 0.42, 0.7, 0.1 - d * 2, 0.53 - d, 0.33)
const feet = (d) => union(ellipse(0.35, 0.92, 0.1 + d, 0.055 + d), ellipse(0.65, 0.92, 0.1 + d, 0.055 + d))

// Lớp vẽ theo thứ tự từ dưới lên
const layers = [
  [union(body(o), earL(o), earR(o), feet(o)), OUTLINE],
  [feet(0), FEET],
  [union(body(0), earL(0), earR(0)), FUR],
  [triangle(0.26, 0.36, 0.31, 0.19, 0.4, 0.33), EAR_INNER],
  [triangle(0.74, 0.36, 0.69, 0.19, 0.6, 0.33), EAR_INNER],
  [ellipse(0.5, 0.72, 0.21, 0.17), BELLY],
  [ellipse(0.37, 0.53, 0.042, 0.058), EYE],
  [ellipse(0.63, 0.53, 0.042, 0.058), EYE],
  [ellipse(0.383, 0.51, 0.015, 0.018), WHITE],
  [ellipse(0.643, 0.51, 0.015, 0.018), WHITE],
  [ellipse(0.29, 0.62, 0.055, 0.03), CHEEK],
  [ellipse(0.71, 0.62, 0.055, 0.03), CHEEK],
  [ellipse(0.5, 0.6, 0.022, 0.014), EYE]
]

function sample(x, y) {
  // Trộn alpha (premultiplied) theo thứ tự lớp
  let r = 0, g = 0, b = 0, a = 0
  for (const [shape, [cr, cg, cb, ca]] of layers) {
    if (!shape(x, y)) continue
    const sa = ca / 255
    r = cr * sa + r * (1 - sa)
    g = cg * sa + g * (1 - sa)
    b = cb * sa + b * (1 - sa)
    a = sa + a * (1 - sa)
  }
  return [r, g, b, a]
}

function render(size, ss = 4) {
  const out = Buffer.alloc(size * size * 4)
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const [sr, sg, sb, sa] = sample((px + (sx + 0.5) / ss) / size, (py + (sy + 0.5) / ss) / size)
          r += sr; g += sg; b += sb; a += sa
        }
      }
      const n = ss * ss
      const i = (py * size + px) * 4
      const alpha = a / n
      // Bỏ premultiply khi ghi ra PNG
      out[i] = alpha > 0 ? Math.round(r / n / alpha) : 0
      out[i + 1] = alpha > 0 ? Math.round(g / n / alpha) : 0
      out[i + 2] = alpha > 0 ? Math.round(b / n / alpha) : 0
      out[i + 3] = Math.round(alpha * 255)
    }
  }
  return out
}

function writePng(file, size) {
  const path = resolve(root, file)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, encodePng(size, size, render(size)))
  console.log(`Đã ghi ${file} (${size}x${size})`)
}

writePng('resources/default-pet.png', 192)
writePng('resources/tray.png', 32)

/** Icon ứng dụng (.ico) cho bộ cài và lối tắt: mỗi cỡ vẽ lại từ hình vector (không phóng ảnh nhỏ), lưu dạng PNG trong ICO. */
function writeIco(file, sizes) {
  const images = sizes.map((size) => encodePng(size, size, render(size)))
  const header = Buffer.alloc(6 + 16 * sizes.length)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2) // 1 = icon
  header.writeUInt16LE(sizes.length, 4)
  let offset = header.length
  sizes.forEach((size, i) => {
    const e = 6 + i * 16
    header[e] = size >= 256 ? 0 : size // 0 nghĩa là 256
    header[e + 1] = size >= 256 ? 0 : size
    header.writeUInt16LE(1, e + 4) // planes
    header.writeUInt16LE(32, e + 6) // bit/pixel
    header.writeUInt32LE(images[i].length, e + 8)
    header.writeUInt32LE(offset, e + 12)
    offset += images[i].length
  })
  const path = resolve(root, file)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, Buffer.concat([header, ...images]))
  console.log(`Đã ghi ${file} (${sizes.join(', ')})`)
}

writeIco('build/icon.ico', [16, 24, 32, 48, 64, 128, 256])

// ---------- Âm thanh nhắc việc (WAV PCM 16-bit mono) ----------
// Hai nốt chuông (E6 rồi B5) với hoạ âm và tắt dần theo hàm mũ.
function writeChime(file) {
  const rate = 22050
  const notes = [
    { start: 0, freq: 1318.5, length: 0.9 },
    { start: 0.18, freq: 987.8, length: 1.1 }
  ]
  const total = Math.ceil(rate * 1.3)
  const samples = new Float32Array(total)
  for (const note of notes) {
    const begin = Math.floor(note.start * rate)
    const count = Math.floor(note.length * rate)
    for (let i = 0; i < count && begin + i < total; i++) {
      const t = i / rate
      const envelope = Math.min(1, t / 0.005) * Math.exp(-t * 5)
      const tone =
        Math.sin(2 * Math.PI * note.freq * t) +
        0.35 * Math.sin(2 * Math.PI * note.freq * 2 * t) +
        0.12 * Math.sin(2 * Math.PI * note.freq * 3 * t)
      samples[begin + i] += 0.32 * envelope * tone
    }
  }
  const data = Buffer.alloc(total * 2)
  for (let i = 0; i < total; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), i * 2)
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + data.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20) // PCM
  header.writeUInt16LE(1, 22) // mono
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(data.length, 40)
  const path = resolve(root, file)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, Buffer.concat([header, data]))
  console.log(`Đã ghi ${file} (${(data.length / 1024).toFixed(0)} KB)`)
}

writeChime('src/renderer/public/sounds/chime.wav')
