// Kiểu cho API mà preload expose ra `window`.
import type { PetApi, SettingsApi } from '../shared/api'

declare global {
  interface Window {
    /** Chỉ có trong cửa sổ nhân vật. */
    petApi: PetApi
    /** Chỉ có trong cửa sổ Cài đặt. */
    settingsApi: SettingsApi
  }
}

export {}
