import { imageSize } from 'image-size'
import { deflateSync, inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { encodeApng, normalizeDelay } from '../src/shared/apng'

interface Chunk {
  type: string
  data: Buffer
}

function readChunks(png: Uint8Array): Chunk[] {
  const buf = Buffer.from(png)
  expect([...buf.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
  const chunks: Chunk[] = []
  let offset = 8
  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset)
    chunks.push({ type: buf.toString('ascii', offset + 4, offset + 8), data: buf.subarray(offset + 8, offset + 8 + length) })
    offset += 12 + length
  }
  return chunks
}

/** Giải bộ lọc Sub để lấy lại RGBA. */
function unfilter(raw: Buffer, width: number, height: number): number[] {
  const stride = width * 4
  const out: number[] = []
  for (let y = 0; y < height; y++) {
    const row = raw.subarray(y * (stride + 1), (y + 1) * (stride + 1))
    expect(row[0]).toBe(1)
    for (let x = 0; x < stride; x++) out.push((row[1 + x]! + (x >= 4 ? out[y * stride + x - 4]! : 0)) & 255)
  }
  return out
}

const deflate = (data: Uint8Array): Uint8Array => new Uint8Array(deflateSync(data))

describe('encodeApng', () => {
  const w = 2
  const h = 2
  const a = new Uint8Array([255, 0, 0, 255, 0, 0, 0, 0, 0, 255, 0, 128, 1, 2, 3, 4])
  const b = new Uint8Array([9, 9, 9, 255, 8, 8, 8, 255, 7, 7, 7, 0, 6, 6, 6, 10])

  it('1 khung: PNG thường, giải nén ra đúng điểm ảnh', async () => {
    const png = await encodeApng(w, h, [{ rgba: a, delayMs: 100 }], deflate)
    const chunks = readChunks(png)
    expect(chunks.map((c) => c.type)).toEqual(['IHDR', 'IDAT', 'IEND'])
    expect(unfilter(inflateSync(chunks[1]!.data), w, h)).toEqual([...a])
    expect(imageSize(png)).toMatchObject({ type: 'png', width: w, height: h })
  })

  it('nhiều khung: acTL + fcTL/fdAT đúng thứ tự, đúng độ trễ, dữ liệu từng khung đúng', async () => {
    const png = await encodeApng(w, h, [{ rgba: a, delayMs: 80 }, { rgba: b, delayMs: 0 }], deflate)
    const chunks = readChunks(png)
    expect(chunks.map((c) => c.type)).toEqual(['IHDR', 'acTL', 'fcTL', 'IDAT', 'fcTL', 'fdAT', 'IEND'])
    expect(chunks[1]!.data.readUInt32BE(0)).toBe(2) // số khung
    expect(chunks[1]!.data.readUInt32BE(4)).toBe(0) // lặp vô hạn

    const [fc0, fc1] = [chunks[2]!.data, chunks[4]!.data]
    expect(fc0.readUInt32BE(0)).toBe(0)
    expect(fc0.readUInt16BE(20)).toBe(80)
    expect(fc0.readUInt16BE(22)).toBe(1000)
    expect(fc1.readUInt32BE(0)).toBe(1)
    expect(fc1.readUInt16BE(20)).toBe(100) // 0 ms → 100 ms như trình duyệt

    const fdAT = chunks[5]!.data
    expect(fdAT.readUInt32BE(0)).toBe(2)
    expect(unfilter(inflateSync(fdAT.subarray(4)), w, h)).toEqual([...b])
    expect(imageSize(png)).toMatchObject({ type: 'png', width: w, height: h })
  })

  it('từ chối khung sai kích thước', async () => {
    await expect(encodeApng(3, 3, [{ rgba: a, delayMs: 100 }], deflate)).rejects.toThrow()
  })

  it('normalizeDelay', () => {
    expect(normalizeDelay(0)).toBe(100)
    expect(normalizeDelay(10)).toBe(100)
    expect(normalizeDelay(40.4)).toBe(40)
  })
})
