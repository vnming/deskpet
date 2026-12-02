// Cửa sổ Cài đặt (React). Đóng cửa sổ chỉ huỷ cửa sổ, app vẫn chạy dưới khay.
import { BrowserWindow } from 'electron'
import type { EventMap } from '../shared/ipc'
import { loadRendererPage, preloadPath } from './paths'

export class SettingsWindow {
  private win: BrowserWindow | null = null

  constructor(private readonly iconPath: string) {}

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
      minWidth: 760,
      minHeight: 540,
      show: false,
      title: 'DeskPet – Cài đặt',
      icon: this.iconPath,
      autoHideMenuBar: true,
      backgroundColor: '#f6f4f1',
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
