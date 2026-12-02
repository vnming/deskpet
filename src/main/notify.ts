// Thông báo Windows (toast). Chỉ hiển thị cục bộ, không gửi gì ra mạng.
import { Notification } from 'electron'

export function showNotification(title: string, body: string, options: { silent: boolean; icon?: string }): void {
  if (!Notification.isSupported()) return
  try {
    new Notification({ title, body, silent: options.silent, icon: options.icon }).show()
  } catch (err) {
    console.warn('[notify] Không hiện được thông báo:', err)
  }
}
