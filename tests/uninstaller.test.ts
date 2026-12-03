// Nút "Gỡ cài đặt": chỉ bật khi có trình gỡ NSIS cạnh file chạy của bản đã cài.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const electron = vi.hoisted(() => ({ app: { isPackaged: true } }))
vi.mock('electron', () => electron)
const { Uninstaller } = await import('../src/main/Uninstaller')

let dir: string
const realExecPath = process.execPath

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'deskpet-install-'))
  writeFileSync(join(dir, 'DeskPet.exe'), '')
  Object.defineProperty(process, 'execPath', { value: join(dir, 'DeskPet.exe'), configurable: true })
  electron.app.isPackaged = true
})

afterEach(() => {
  Object.defineProperty(process, 'execPath', { value: realExecPath, configurable: true })
  rmSync(dir, { recursive: true, force: true })
})

describe('Uninstaller', () => {
  it('bản đã cài: tìm thấy trình gỡ cạnh DeskPet.exe', () => {
    writeFileSync(join(dir, 'Uninstall DeskPet.exe'), '')
    const u = new Uninstaller()
    expect(u.supported).toBe(true)
    expect(u.path).toBe(join(dir, 'Uninstall DeskPet.exe'))
  })

  it('bản chạy không cần cài (win-unpacked): không có trình gỡ', () => {
    const u = new Uninstaller()
    expect(u.supported).toBe(false)
    expect(u.run(() => undefined)).toMatchObject({ ok: false })
  })

  it('bản dev: không bao giờ bật', () => {
    writeFileSync(join(dir, 'Uninstall DeskPet.exe'), '')
    electron.app.isPackaged = false
    expect(new Uninstaller().supported).toBe(false)
  })
})
