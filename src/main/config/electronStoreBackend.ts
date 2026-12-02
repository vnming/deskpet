// Backend lưu trữ thật: electron-store (file JSON trong userData).
import Store from 'electron-store'
import type { AppConfig } from '../../shared/types'
import type { StoreBackend } from '../ConfigStore'

export function createElectronStoreBackend(): StoreBackend {
  // Không dùng schema/migrations của electron-store: tự xử lý trong ConfigStore để test được.
  const store = new Store<Record<string, unknown>>({
    name: 'config',
    clearInvalidConfig: true,
    accessPropertiesByDotNotation: false
  })
  return {
    read: () => store.store,
    write: (data: AppConfig) => {
      store.store = { ...data }
    }
  }
}
