// Điểm vào main process: vòng đời app, single instance, nối các service lại với nhau.
import { Menu, app } from 'electron'
import { IPC } from '../shared/ipc'
import type { AppSettings } from '../shared/types'
import { registerAssetScheme, installAssetProtocol } from './assetProtocol'
import { AutoStart } from './AutoStart'
import { CharacterImporter } from './CharacterImporter'
import { createElectronStoreBackend } from './config/electronStoreBackend'
import { ConfigStore } from './ConfigStore'
import { IdleWatcher } from './IdleWatcher'
import { registerIpcHandlers } from './ipcHandlers'
import { petContextMenuTemplate, type AppActions } from './menus'
import { charactersRoot, resourcePath } from './paths'
import { PetManager } from './PetManager'
import { ScreenService } from './ScreenService'
import { installNavigationGuards } from './security'
import { SettingsWindow } from './SettingsWindow'
import { TrayService } from './TrayService'

const DEFAULT_CHARACTER_NAME = 'Mèo Cam'

if (!app.requestSingleInstanceLock()) {
  // Đã có một bản đang chạy: bản đó sẽ nhận sự kiện 'second-instance' và mở Cài đặt.
  app.quit()
} else {
  registerAssetScheme()
  installNavigationGuards()
  app.setAppUserModelId('com.deskpet.app')
  void app.whenReady().then(bootstrap)
}

async function bootstrap(): Promise<void> {
  const store = new ConfigStore(createElectronStoreBackend())
  const importer = new CharacterImporter(charactersRoot())
  const screens = new ScreenService()
  const autoStart = new AutoStart()
  const trayIcon = resourcePath('tray.png')
  const settingsWindow = new SettingsWindow(trayIcon)
  let quitting = false

  installAssetProtocol(charactersRoot())
  screens.start()

  // Lần chạy đầu (hoặc đã xoá hết): tạo nhân vật mặc định từ ảnh có sẵn.
  if (store.get().characters.length === 0) {
    try {
      const profile = await importer.importFile(resourcePath('default-pet.png'), DEFAULT_CHARACTER_NAME)
      store.addCharacter(profile, true)
    } catch (err) {
      console.error('[bootstrap] Không tạo được nhân vật mặc định:', err)
    }
  }

  // Đồng bộ auto-start với trạng thái thật của Windows (bản đã đóng gói).
  if (autoStart.supported) store.updateSettings({ autoStart: autoStart.isEnabledInOs() })

  const pets = new PetManager(screens, {
    showContextMenu: (pet) => {
      const menu = Menu.buildFromTemplate(petContextMenuTemplate(store.get(), pet.characterId, actions))
      pet.hold(true)
      menu.popup({ window: pet.win, callback: () => pet.hold(false) })
    },
    savePosition: (id, foot) => {
      if (!quitting) store.setCharacterPosition(id, foot)
    }
  })

  const idleWatcher = new IdleWatcher(
    () => store.get().settings.sleepAfterMinutes,
    (idle) => pets.setUserIdle(idle)
  )

  const applySettings = (patch: Partial<AppSettings>): AppSettings => {
    if (patch.autoStart !== undefined) autoStart.apply(patch.autoStart)
    const next = store.updateSettings(patch)
    if (patch.sleepAfterMinutes !== undefined) idleWatcher.check()
    return next
  }

  const removeCharacter = async (id: string): Promise<void> => {
    if (store.removeCharacter(id)) await importer.removeFiles(id)
  }

  const actions: AppActions = {
    applySettings,
    setActiveCharacter: (id) => store.setActiveCharacter(id),
    updateCharacter: (id, patch) => store.updateCharacter(id, patch),
    openSettings: () => settingsWindow.open(),
    quit: () => app.quit()
  }

  const tray = new TrayService(trayIcon, actions, autoStart.supported)

  registerIpcHandlers({
    store,
    pets,
    settingsWindow,
    importer,
    appInfo: { version: app.getVersion(), autoStartSupported: autoStart.supported },
    applySettings,
    removeCharacter
  })

  store.onChange((config) => {
    if (quitting) return
    pets.sync(config)
    tray.refresh(config)
    settingsWindow.send(IPC.settingsConfigChanged, config)
  })

  app.on('second-instance', () => settingsWindow.open())
  // App sống dưới khay: đóng hết cửa sổ không thoát app.
  app.on('window-all-closed', () => {})
  app.on('before-quit', () => {
    if (quitting) return
    // Lưu vị trí cuối cùng (khi đi lang thang không ghi file liên tục, chỉ ghi lúc tiếp đất và lúc thoát).
    const positions = pets.currentPositions()
    quitting = true
    for (const [id, foot] of positions) store.setCharacterPosition(id, foot)
    idleWatcher.stop()
    pets.destroyAll()
    tray.destroy()
  })

  const config = store.get()
  tray.create(config)
  pets.sync(config)
  idleWatcher.start()
  if (store.readOnly) console.warn('[config] File cấu hình thuộc version mới hơn: chạy ở chế độ chỉ đọc.')
}
