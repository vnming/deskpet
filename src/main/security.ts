// Chặn điều hướng và mở cửa sổ mới cho mọi webContents.
// App không có nội dung web bên ngoài, nên mọi điều hướng lạ đều bị từ chối.
import { app, shell } from 'electron'

export function installNavigationGuards(): void {
  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(({ url }) => {
      // Link http(s) (nếu sau này có) mở bằng trình duyệt mặc định.
      if (url.startsWith('https://') || url.startsWith('http://')) void shell.openExternal(url)
      return { action: 'deny' }
    })
    contents.on('will-navigate', (event, url) => {
      const devUrl = process.env.ELECTRON_RENDERER_URL
      if (!app.isPackaged && devUrl && url.startsWith(devUrl)) return // HMR reload
      event.preventDefault()
    })
  })
}
