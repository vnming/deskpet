// Đường dẫn dùng trong main process.
import { app, type BrowserWindow } from 'electron'
import { join } from 'node:path'

/** Thư mục chứa ảnh mặc định, icon tray. */
export function resourcePath(...parts: string[]): string {
  const base = app.isPackaged ? process.resourcesPath : join(app.getAppPath(), 'resources')
  return join(base, ...parts)
}

/** userData/characters: nơi lưu ảnh nhân vật đã import. */
export function charactersRoot(): string {
  return join(app.getPath('userData'), 'characters')
}

export function preloadPath(name: 'pet' | 'settings'): string {
  return join(__dirname, '../preload', `${name}.js`)
}

/** Nạp trang renderer: dev server khi chạy `npm run dev`, file đã build khi chạy thật. */
export function loadRendererPage(win: BrowserWindow, page: 'pet' | 'settings'): Promise<void> {
  const devUrl = process.env.ELECTRON_RENDERER_URL
  if (!app.isPackaged && devUrl) return win.loadURL(`${devUrl}/${page}/index.html`)
  return win.loadFile(join(__dirname, `../renderer/${page}/index.html`))
}
