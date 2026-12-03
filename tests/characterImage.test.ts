// Lưu ảnh đã bỏ nền / khôi phục ảnh gốc: kiểm tra file trên đĩa và chặn dữ liệu sai.
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CharacterProfile } from '../src/shared/types'

vi.mock('electron', () => ({ dialog: {} }))
const { CharacterImporter, ImportError } = await import('../src/main/CharacterImporter')

function crc32(buf: Buffer): number {
  let c = ~0
  for (const byte of buf) {
    c ^= byte
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1
  }
  return ~c >>> 0
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

/** PNG RGBA trong suốt hoàn toàn, kích thước tuỳ ý. */
function png(width: number, height: number): Uint8Array {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 6
  const raw = Buffer.alloc((width * 4 + 1) * height)
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(raw)),
      chunk('IEND', Buffer.alloc(0))
    ])
  )
}

let root: string
let importer: InstanceType<typeof CharacterImporter>

function profile(overrides: Partial<CharacterProfile> = {}): CharacterProfile {
  return {
    id: 'cat',
    name: 'Mèo',
    imageFile: 'sprite.png',
    originalImageFile: null,
    naturalWidth: 4,
    naturalHeight: 3,
    scale: 1,
    flipped: false,
    anchor: { x: 0.5, y: 1 },
    position: null,
    createdAt: 0,
    dialogue: { idle: [], click: [], drag: [], morning: [] },
    sheet: null,
    ...overrides
  }
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'deskpet-img-'))
  mkdirSync(join(root, 'cat'))
  writeFileSync(join(root, 'cat', 'sprite.png'), png(4, 3))
  importer = new CharacterImporter(root)
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('ảnh đã bỏ nền', () => {
  it('lưu file mới, giữ ảnh gốc, lần sau thay bản cũ; khôi phục xoá bản đã cắt', async () => {
    const first = await importer.saveProcessedImage(profile(), png(4, 3))
    expect(first.originalImageFile).toBe('sprite.png')
    expect(first.imageFile).toMatch(/^nobg-\d+\.png$/)
    expect(existsSync(join(root, 'cat', first.imageFile))).toBe(true)

    await new Promise((r) => setTimeout(r, 2))
    const second = await importer.saveProcessedImage(profile(first), png(4, 3))
    expect(second.originalImageFile).toBe('sprite.png')
    expect(readdirSync(join(root, 'cat')).sort()).toEqual([second.imageFile, 'sprite.png'].sort())

    const restored = await importer.restoreOriginal(profile(second))
    expect(restored).toEqual({ imageFile: 'sprite.png', originalImageFile: null })
    expect(readdirSync(join(root, 'cat'))).toEqual(['sprite.png'])
  })

  it('từ chối ảnh sai kích thước hoặc không phải PNG', async () => {
    await expect(importer.saveProcessedImage(profile(), png(5, 3))).rejects.toBeInstanceOf(ImportError)
    await expect(importer.saveProcessedImage(profile(), new Uint8Array([1, 2, 3]))).rejects.toBeInstanceOf(ImportError)
    expect(readdirSync(join(root, 'cat'))).toEqual(['sprite.png'])
  })

  it('nhân vật GIF: lưu bản APNG/PNG, ảnh gốc vẫn là file GIF', async () => {
    writeFileSync(join(root, 'cat', 'sprite.gif'), 'GIF89a')
    const saved = await importer.saveProcessedImage(profile({ imageFile: 'sprite.gif' }), png(4, 3))
    expect(saved.originalImageFile).toBe('sprite.gif')
    expect(saved.imageFile).toMatch(/\.png$/)
  })

  it('không có ảnh gốc thì không khôi phục được', async () => {
    await expect(importer.restoreOriginal(profile())).rejects.toBeInstanceOf(ImportError)
  })
})
