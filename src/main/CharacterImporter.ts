// Import ảnh nhân vật: chọn file, kiểm tra, copy vào userData/characters/<id>/.
import { dialog, type BrowserWindow } from 'electron'
import { imageSize } from 'image-size'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { basename, extname, join, resolve, sep } from 'node:path'
import { IMPORT_EXTENSIONS, IMPORT_MAX_BYTES, IMPORT_MAX_DIMENSION } from '../shared/constants'
import type { ImportResult } from '../shared/ipc'
import type { CharacterProfile } from '../shared/types'
import { DEFAULT_ANCHOR, DEFAULT_DIALOGUE } from './config/schema'

/** Loại ảnh image-size nhận ra -> phần mở rộng hợp lệ. */
const TYPE_TO_EXT: Record<string, (typeof IMPORT_EXTENSIONS)[number]> = {
  png: 'png',
  webp: 'webp',
  gif: 'gif'
}

export class ImportError extends Error {}

export class CharacterImporter {
  constructor(private readonly root: string) {}

  /** Mở hộp thoại chọn ảnh rồi import. */
  async pickAndImport(parent: BrowserWindow | null): Promise<ImportResult> {
    const options: Electron.OpenDialogOptions = {
      title: 'Chọn ảnh nhân vật',
      properties: ['openFile'],
      filters: [{ name: 'Ảnh (PNG, WebP, GIF)', extensions: [...IMPORT_EXTENSIONS] }]
    }
    const result = parent ? await dialog.showOpenDialog(parent, options) : await dialog.showOpenDialog(options)
    const file = result.filePaths[0]
    if (result.canceled || !file) return { ok: false, canceled: true }
    return this.importPath(file)
  }

  /** Import một file theo đường dẫn, gom lỗi thành ImportResult. Dùng cho hộp thoại chọn file và kéo-thả. */
  async importPath(file: string): Promise<ImportResult> {
    try {
      return { ok: true, character: await this.importFile(file) }
    } catch (err) {
      const message = err instanceof ImportError ? err.message : 'Không đọc được file ảnh.'
      if (!(err instanceof ImportError)) console.error('[import]', err)
      return { ok: false, canceled: false, error: message }
    }
  }

  /** Copy ảnh vào thư mục nhân vật mới và trả về hồ sơ (chưa lưu vào cấu hình). */
  async importFile(sourcePath: string, name?: string): Promise<CharacterProfile> {
    const info = await stat(sourcePath)
    if (!info.isFile()) throw new ImportError('Đường dẫn không phải là file.')
    if (info.size > IMPORT_MAX_BYTES) {
      throw new ImportError(`Ảnh quá lớn (tối đa ${IMPORT_MAX_BYTES / 1024 / 1024} MB).`)
    }

    const buffer = await readFile(sourcePath)
    let dims: ReturnType<typeof imageSize>
    try {
      dims = imageSize(buffer)
    } catch {
      throw new ImportError('File không phải ảnh PNG/WebP/GIF hợp lệ.')
    }
    // Dựa vào nội dung file, không tin phần mở rộng.
    const ext = dims.type ? TYPE_TO_EXT[dims.type] : undefined
    if (!ext) throw new ImportError('Chỉ hỗ trợ ảnh PNG, WebP hoặc GIF.')
    const { width, height } = dims
    if (!width || !height) throw new ImportError('Không đọc được kích thước ảnh.')
    if (width > IMPORT_MAX_DIMENSION || height > IMPORT_MAX_DIMENSION) {
      throw new ImportError(`Ảnh quá lớn (tối đa ${IMPORT_MAX_DIMENSION}×${IMPORT_MAX_DIMENSION} px).`)
    }

    const id = randomUUID()
    const imageFile = `sprite.${ext}`
    const dir = this.characterDir(id)
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, imageFile), buffer)

    // Ảnh lớn: mặc định thu nhỏ về chiều cao ~200px cho vừa màn hình.
    const scale = height > 240 ? Math.max(0.1, Math.round((200 / height) * 100) / 100) : 1

    return {
      id,
      name: (name ?? basename(sourcePath, extname(sourcePath))).trim().slice(0, 60) || 'Nhân vật',
      imageFile,
      naturalWidth: width,
      naturalHeight: height,
      scale,
      flipped: false,
      anchor: { ...DEFAULT_ANCHOR },
      position: null,
      createdAt: Date.now(),
      dialogue: structuredClone(DEFAULT_DIALOGUE),
      sheet: null
    }
  }

  async removeFiles(id: string): Promise<void> {
    await rm(this.characterDir(id), { recursive: true, force: true })
  }

  /** Thư mục của nhân vật; chặn id chứa ký tự đường dẫn. */
  private characterDir(id: string): string {
    const root = resolve(this.root)
    const dir = resolve(root, id)
    if (!dir.startsWith(root + sep) || basename(dir) !== id) throw new Error(`id nhân vật không hợp lệ: ${id}`)
    return dir
  }
}
