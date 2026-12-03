// Mở trình gỡ cài đặt NSIS (do electron-builder tạo cạnh DeskPet.exe) từ trong app.
import { app } from 'electron'
import { spawn } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

export class Uninstaller {
  /** Đường dẫn trình gỡ, null khi chạy dev hoặc bản không cài (vd. thư mục win-unpacked). */
  readonly path: string | null

  constructor() {
    this.path = app.isPackaged ? findUninstaller(dirname(process.execPath)) : null
  }

  get supported(): boolean {
    return this.path !== null
  }

  /**
   * Chạy trình gỡ (tách khỏi app) rồi thoát để nó gỡ được file đang dùng.
   * `deleteAppData`: trình gỡ xoá cả thư mục dữ liệu %APPDATA%\deskpet sau khi app đã đóng.
   */
  run(quit: () => void, deleteAppData = false): { ok: true } | { ok: false; error: string } {
    if (!this.path) return { ok: false, error: 'Bản này không được cài bằng bộ cài nên không có trình gỡ cài đặt.' }
    try {
      spawn(this.path, deleteAppData ? ['--delete-app-data'] : [], { detached: true, stdio: 'ignore' }).unref()
    } catch (err) {
      console.error('[uninstall]', err)
      return { ok: false, error: 'Không mở được trình gỡ cài đặt.' }
    }
    setTimeout(quit, 300)
    return { ok: true }
  }
}

function findUninstaller(installDir: string): string | null {
  try {
    const file = readdirSync(installDir).find((name) => /^Uninstall .+\.exe$/i.test(name))
    return file ? join(installDir, file) : null
  } catch {
    return null
  }
}
