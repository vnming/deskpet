// Cửa sổ Cài đặt (React). Đóng cửa sổ chỉ huỷ cửa sổ, app vẫn chạy dưới khay.
import { BrowserWindow, app, nativeTheme } from 'electron'
import { THEME_WINDOW_BACKGROUND } from '../shared/constants'
import type { EventMap } from '../shared/ipc'
import type { ThemeMode } from '../shared/types'
import { versionLabel } from '../shared/version'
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
      // Dùng thanh tiêu đề của Windows (màu sáng/tối theo nativeTheme.themeSource); không cho phóng to.
      maximizable: false,
      title: `DeskPet ${versionLabel(app.getVersion())} – Cài đặt`,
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
    // Giữ tiêu đề có số phiên bản: không cho <title> của trang ghi đè.
    win.on('page-title-updated', (event) => event.preventDefault())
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
