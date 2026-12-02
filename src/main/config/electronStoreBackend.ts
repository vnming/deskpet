// Backend lưu trữ thật: electron-store (file JSON trong userData).
import { app } from 'electron'
import Store from 'electron-store'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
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
    },
    backup: (raw, fromVersion) => {
      // Ghi đè bản sao lưu cùng version: chỉ cần bản gần nhất trước khi nâng cấp.
      const file = join(app.getPath('userData'), `config.backup-v${fromVersion}.json`)
      writeFileSync(file, JSON.stringify(raw, null, 2), 'utf8')
    }
  }
}
