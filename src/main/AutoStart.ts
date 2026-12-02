// Khởi động cùng Windows qua app.setLoginItemSettings.
// Khi chạy dev (chưa đóng gói), KHÔNG đăng ký thật: nếu đăng ký, Windows sẽ chạy electron.exe trần
// khi đăng nhập. Lúc đó chỉ lưu lựa chọn vào cấu hình.
import { app } from 'electron'

export class AutoStart {
  get supported(): boolean {
    return app.isPackaged
  }

  /** Trạng thái thật trong hệ điều hành (chỉ có nghĩa khi supported). */
  isEnabledInOs(): boolean {
    return this.supported && app.getLoginItemSettings().openAtLogin
  }

  apply(enabled: boolean): void {
    if (!this.supported) {
      console.info(`[auto-start] Bản dev: bỏ qua đăng ký (openAtLogin=${enabled}).`)
      return
    }
    app.setLoginItemSettings({ openAtLogin: enabled })
  }
}
