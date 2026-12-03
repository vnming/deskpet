// Điểm vào main process: vòng đời app, single instance, nối các service lại với nhau.
import { Menu, app, nativeTheme, session } from 'electron'
import { IPC } from '../shared/ipc'
import { SNOOZE_MINUTES } from '../shared/constants'
import type { AppSettings, SettingsPatch } from '../shared/types'
import { registerAssetScheme, installAssetProtocol } from './assetProtocol'
import { AutoStart } from './AutoStart'
import { CharacterImporter } from './CharacterImporter'
import { createElectronStoreBackend } from './config/electronStoreBackend'
import { DEFAULT_SETTINGS } from './config/schema'
import { ConfigStore } from './ConfigStore'
import { FullscreenWatcher } from './fullscreen'
import { IdleWatcher } from './IdleWatcher'
import { LedgeService } from './LedgeService'
import { loadWin32 } from './native/win32'
import { registerIpcHandlers } from './ipcHandlers'
import { petContextMenuTemplate, type AppActions } from './menus'
import { charactersRoot, resourcePath } from './paths'
import { showNotification } from './notify'
import { PetManager, isDoNotDisturb } from './PetManager'
import { ReminderService } from './ReminderService'
import { ScreenService } from './ScreenService'
import { installNavigationGuards } from './security'
import { SettingsWindow } from './SettingsWindow'
import { Uninstaller } from './Uninstaller'
import { TrayService } from './TrayService'

const DEFAULT_CHARACTER_NAME = 'Mèo Cam'

if (!app.requestSingleInstanceLock()) {
  // Đã có một bản đang chạy: bản đó sẽ nhận sự kiện 'second-instance' và mở Cài đặt.
  app.quit()
} else {
  registerAssetScheme()
  installNavigationGuards()
  app.setAppUserModelId('com.deskpet.app')
  app
    .whenReady()
    .then(bootstrap)
    .catch((err: unknown) => {
      console.error('[bootstrap] Khởi động thất bại:', err)
      app.exit(1)
    })
}

async function bootstrap(): Promise<void> {
  const store = new ConfigStore(createElectronStoreBackend())
  const importer = new CharacterImporter(charactersRoot())
  const screens = new ScreenService()
  const autoStart = new AutoStart()
  const uninstaller = new Uninstaller()
  const trayIcon = resourcePath('tray.png')
  nativeTheme.themeSource = store.get().settings.themeMode
  const settingsWindow = new SettingsWindow(trayIcon, () => store.get().settings.themeMode)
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
      pet.hold('menu', true)
      menu.popup({ window: pet.win, callback: () => pet.hold('menu', false) })
    },
    savePosition: (id, foot) => {
      if (!quitting) store.setCharacterPosition(id, foot)
    },
    markGreeted: (dateKey) => {
      if (!quitting) store.updateSettings({ lastMorningGreeting: dateKey })
    }
  })

  // ----- Nhắc việc -----
  const reminders: ReminderService = new ReminderService(store, {
    reminder: (reminder, late) => {
      const text = late ? `(Trễ) ${reminder.text}` : reminder.text
      const dnd = isDoNotDisturb(store.get().settings, Date.now())
      // Không làm phiền: chỉ thông báo Windows, không hiện nhân vật/không phát âm thanh.
      const shown =
        !dnd &&
        pets.say(text, {
          kind: 'reminder',
          actions: ['done', 'snooze'],
          sound: reminder.sound,
          sticky: true,
          onClosed: (reason) => {
            if (reason === 'snooze') reminders.snooze(reminder.id, SNOOZE_MINUTES)
          }
        })
      // Không có nhân vật để nói thì luôn thông báo, để không lỡ lời nhắc.
      if (reminder.notify || !shown) {
        showNotification('DeskPet nhắc bạn', text, { silent: dnd || shown || !reminder.sound, icon: trayIcon })
      }
    },
    pomodoro: (message) => {
      const dnd = isDoNotDisturb(store.get().settings, Date.now())
      const shown = !dnd && pets.say(message, { sound: true })
      if (!shown) showNotification('Pomodoro', message, { silent: dnd, icon: trayIcon })
    }
  })

  // ----- Không làm phiền: hẹn giờ tự tắt -----
  let dndTimer: NodeJS.Timeout | null = null
  const scheduleDndEnd = (settings: AppSettings): void => {
    if (dndTimer) clearTimeout(dndTimer)
    dndTimer = null
    const until = settings.doNotDisturbUntil
    if (until === null) return
    const ms = until - Date.now()
    if (ms <= 0) {
      setImmediate(() => store.updateSettings({ doNotDisturbUntil: null }))
    } else if (ms < 2 ** 31 - 1) {
      dndTimer = setTimeout(() => store.updateSettings({ doNotDisturbUntil: null }), ms + 50)
    }
  }

  // Tự ẩn nhân vật khi có ứng dụng toàn màn hình (cần Win32 qua koffi; không có thì bỏ qua tính năng này).
  const win32 = loadWin32()
  const fullscreenWatcher = win32
    ? new FullscreenWatcher(
        win32,
        (monitor) => screens.displayIdForPhysicalRect(monitor),
        (displayIds) => pets.setFullscreenDisplays(displayIds)
      )
    : null

  // Đi trên mép trên cửa sổ khác (tuỳ chọn, mặc định tắt).
  const ledgeService = win32
    ? new LedgeService(
        win32,
        (rect) => screens.physicalToDipRect(rect),
        (ledges) => pets.setLedges(ledges),
        () => pets.anyPetOnLedge()
      )
    : null

  const idleWatcher = new IdleWatcher(
    () => store.get().settings.sleepAfterMinutes,
    (idle) => pets.setUserIdle(idle)
  )

  const applySettings = (patch: SettingsPatch): AppSettings => {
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
    setCharacterShown: (id, shown) => {
      store.setCharacterShown(id, shown)
    },
    updateCharacter: (id, patch) => store.updateCharacter(id, patch),
    pomodoro: (action) => {
      if (action === 'start') reminders.pomodoroStart()
      else if (action === 'stop') reminders.pomodoroStop()
      else reminders.pomodoroSkip()
    },
    pomodoroStatus: () => reminders.pomodoroStatus(),
    openSettings: () => settingsWindow.open(),
    quit: () => app.quit()
  }

  const tray = new TrayService(trayIcon, actions, autoStart.supported)

  registerIpcHandlers({
    store,
    pets,
    settingsWindow,
    importer,
    appInfo: { version: app.getVersion(), autoStartSupported: autoStart.supported, uninstallSupported: uninstaller.supported },
    uninstall: async (choices) => {
      if (!uninstaller.supported) return uninstaller.run(() => app.quit())
      const all = choices.characters && choices.reminders && choices.settings && choices.cache
      // Chọn hết: để trình gỡ xoá cả thư mục dữ liệu sau khi app đóng (sạch cả file đang bị khoá).
      if (!all) {
        if (choices.characters) for (const c of store.get().characters) await removeCharacter(c.id)
        if (choices.reminders) for (const r of store.get().reminders) store.removeReminder(r.id)
        if (choices.settings) {
          store.updateSettings(structuredClone(DEFAULT_SETTINGS))
          store.setPomodoro(null)
        }
        if (choices.cache) {
          await session.defaultSession.clearCache()
          await session.defaultSession.clearCodeCaches({})
          await session.defaultSession.clearStorageData({ storages: ['localstorage', 'cachestorage', 'shadercache', 'serviceworkers'] })
        }
      }
      return uninstaller.run(() => app.quit(), all)
    },
    getLedgeStatus: () => {
      const windows = ledgeService?.currentWindows ?? []
      const info = pets.primaryLedgeInfo()
      return {
        enabled: store.get().settings.walkOnWindows && ledgeService !== null,
        windowCount: windows.length,
        usableCount: info?.usable ?? 0,
        // Phóng to = mép trên sát đỉnh màn hình (trong 2 px của workArea).
        maximizedCount: windows.filter((w) => screens.isNearWorkAreaTop(w)).length,
        neededHeadroom: info?.neededHeadroom ?? null
      }
    },
    reminders,
    applySettings,
    removeCharacter
  })

  store.onChange((config) => {
    if (quitting) return
    pets.sync(config)
    tray.refresh(config)
    scheduleDndEnd(config.settings)
    ledgeService?.setEnabled(config.settings.walkOnWindows)
    // Thanh tiêu đề Windows, menu khay và prefers-color-scheme của Settings theo chế độ người dùng chọn.
    nativeTheme.themeSource = config.settings.themeMode
    settingsWindow.send(IPC.settingsConfigChanged, config)
  })
  // Làm mới menu khay mỗi 30 giây (thời gian còn lại của pomodoro / Không làm phiền).
  const trayRefresh = setInterval(() => tray.refresh(store.get()), 30_000)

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
    fullscreenWatcher?.stop()
    ledgeService?.stop()
    reminders.stop()
    clearInterval(trayRefresh)
    if (dndTimer) clearTimeout(dndTimer)
    pets.destroyAll()
    tray.destroy()
  })

  const config = store.get()
  tray.create(config)
  pets.sync(config)
  scheduleDndEnd(config.settings)
  idleWatcher.start()
  fullscreenWatcher?.start()
  ledgeService?.setEnabled(config.settings.walkOnWindows)
  reminders.start()
  if (store.readOnly) console.warn('[config] File cấu hình thuộc version mới hơn: chạy ở chế độ chỉ đọc.')
}
