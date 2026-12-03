// Cửa sổ Cài đặt (React). Đóng cửa sổ chỉ huỷ cửa sổ, app vẫn chạy dưới khay.
import { BrowserWindow, nativeTheme } from 'electron'
import { THEME_WINDOW_BACKGROUND } from '../shared/constants'
import type { EventMap } from '../shared/ipc'
import type { ThemeMode } from '../shared/types'
import { loadRendererPage, preloadPath } from './paths'

export class SettingsWindow {
  private win: BrowserWindow | null = null

  constructor(
    private readonly iconPath: string,
    /** Chế độ giao diện đang chọn, để tô màu nền cửa sổ đúng ngay từ khung hình đầu. */
    private readonly getThemeMode: () => ThemeMode
  ) {}

  private backgroundColor(): string {
    const mode = this.getThemeMode()
    const dark = mode === 'dark' || (mode === 'system' && nativeTheme.shouldUseDarkColors)
    return THEME_WINDOW_BACKGROUND[dark ? 'dark' : 'light']
  }

  open(): void {
    if (this.win && !this.win.isDestroyed()) {
      if (this.win.isMinimized()) this.win.restore()
      this.win.show()
      this.win.focus()
      return
    }

    const win = new BrowserWindow({
      width: 920,
      height: 640,
      minWidth: 720,
      minHeight: 520,
      show: false,
      // Thanh tiêu đề tự vẽ trong renderer (bo tròn, theo theme); nút phóng to bị bỏ chủ ý.
      frame: false,
      maximizable: false,
      title: 'DeskPet – Cài đặt',
      icon: this.iconPath,
      autoHideMenuBar: true,
      backgroundColor: this.backgroundColor(),
      webPreferences: {
        preload: preloadPath('settings'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    })
    win.setMenu(null)
    win.once('ready-to-show', () => win.show())
    win.on('closed', () => {
      if (this.win === win) this.win = null
    })
    this.win = win
    void loadRendererPage(win, 'settings')
  }

  get window(): BrowserWindow | null {
    return this.win && !this.win.isDestroyed() ? this.win : null
  }

  isSender(webContentsId: number): boolean {
    return this.window?.webContents.id === webContentsId
  }

  send<C extends keyof EventMap>(channel: C, payload: EventMap[C]): void {
    this.window?.webContents.send(channel, payload)
  }
}
