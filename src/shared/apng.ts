// Ghi PNG / APNG (PNG động) từ các khung RGBA. Dùng cho ảnh GIF động sau khi bỏ nền:
// APNG giữ được alpha đầy đủ (viền mịn) mà GIF không có, và <img> của Chromium tự chạy hoạt ảnh.
// Hàm nén (zlib/deflate) được truyền vào để dùng được cả trong renderer (CompressionStream) lẫn Node (zlib, test).

export interface ApngFrame {
  rgba: Uint8Array | Uint8ClampedArray
  /** Thời gian hiện khung, ms. */
  delayMs: number
}

export type Deflate = (data: Uint8Array) => Promise<Uint8Array> | Uint8Array

/** Trình duyệt coi độ trễ ≤ 10 ms của GIF là 100 ms; giữ đúng cảm giác tốc độ như GIF gốc. */
export function normalizeDelay(delayMs: number): number {
  return !Number.isFinite(delayMs) || delayMs <= 10 ? 100 : Math.round(delayMs)
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function u32(value: number): Uint8Array {
  return new Uint8Array([(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255])
}

function u16(value: number): Uint8Array {
  return new Uint8Array([(value >>> 8) & 255, value & 255])
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0))
  let offset = 0
  for (const p of parts) {
    out.set(p, offset)
    offset += p.length
  }
  return out
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const body = concat([new TextEncoder().encode(type), data])
  return concat([u32(data.length), body, u32(crc32(body))])
}

/** Dòng quét PNG: mỗi hàng thêm 1 byte bộ lọc. Dùng bộ lọc "Sub" (nén tốt hơn với vùng trong suốt/màu phẳng). */
function scanlines(rgba: Uint8Array | Uint8ClampedArray, width: number, height: number): Uint8Array {
  const stride = width * 4
  const out = new Uint8Array((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    const row = y * stride
    const dst = y * (stride + 1)
    out[dst] = 1
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? rgba[row + x - 4]! : 0
      out[dst + 1 + x] = (rgba[row + x]! - left) & 255
    }
  }
  return out
}

/** Ghi PNG (1 khung) hoặc APNG (nhiều khung, lặp vô hạn). Mỗi khung là ảnh đầy đủ, thay hẳn khung trước. */
export async function encodeApng(width: number, height: number, frames: ApngFrame[], deflate: Deflate): Promise<Uint8Array> {
  if (frames.length === 0) throw new Error('Không có khung hình')
  for (const f of frames) if (f.rgba.length !== width * height * 4) throw new Error('Khung hình sai kích thước')

  const header = concat([u32(width), u32(height), new Uint8Array([8, 6, 0, 0, 0])])
  const parts: Uint8Array[] = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header)]
  const animated = frames.length > 1
  if (animated) parts.push(chunk('acTL', concat([u32(frames.length), u32(0)])))

  let sequence = 0
  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i]!
    if (animated) {
      const control = concat([
        u32(sequence++),
        u32(width),
        u32(height),
        u32(0),
        u32(0),
        u16(normalizeDelay(frame.delayMs)),
        u16(1000),
        // dispose_op = NONE, blend_op = SOURCE: khung sau ghi đè toàn bộ, kể cả điểm trong suốt.
        new Uint8Array([0, 0])
      ])
      parts.push(chunk('fcTL', control))
    }
    const data = await deflate(scanlines(frame.rgba, width, height))
    parts.push(i === 0 ? chunk('IDAT', data) : chunk('fdAT', concat([u32(sequence++), data])))
  }
  parts.push(chunk('IEND', new Uint8Array(0)))
  return concat(parts)
}
