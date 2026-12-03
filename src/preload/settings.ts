// Preload cho cửa sổ Cài đặt.
import { contextBridge, webUtils } from 'electron'
import type { SettingsApi } from '../shared/api'
import { IPC } from '../shared/ipc'
import { invoke, send, subscribe } from './typedIpc'

const api: SettingsApi = {
  getConfig: () => invoke(IPC.settingsGetConfig),
  getAppInfo: () => invoke(IPC.settingsGetAppInfo),
  getLedgeStatus: () => invoke(IPC.settingsGetLedgeStatus),
  importCharacter: () => invoke(IPC.settingsImportCharacter),
  importCharacterFile: async (file) => {
    const path = webUtils.getPathForFile(file)
    if (!path) return { ok: false, canceled: false, error: 'Không đọc được đường dẫn file đã thả.' }
    return invoke(IPC.settingsImportCharacterPath, { path })
  },
  saveProcessedImage: (id, png) => invoke(IPC.settingsSaveProcessedImage, { id, png }),
  restoreOriginalImage: (id) => invoke(IPC.settingsRestoreOriginalImage, { id }),
  uninstall: (choices) => invoke(IPC.settingsUninstall, choices),
  removeCharacter: (id) => invoke(IPC.settingsRemoveCharacter, { id }),
  setShown: (id, shown) => invoke(IPC.settingsSetShown, { id, shown }),
  makePrimary: (id) => invoke(IPC.settingsMakePrimary, { id }),
  updateCharacter: (id, patch) => invoke(IPC.settingsUpdateCharacter, { id, patch }),
  previewScale: (id, scale) => send(IPC.settingsPreviewScale, { id, scale }),
  updateSettings: (patch) => invoke(IPC.settingsUpdateSettings, patch),
  previewSpeech: (request) => invoke(IPC.settingsPreviewSpeech, request),
  saveReminder: (id, input) => invoke(IPC.settingsSaveReminder, { id, input }),
  deleteReminder: (id) => invoke(IPC.settingsDeleteReminder, { id }),
  testReminder: (id) => invoke(IPC.settingsTestReminder, { id }),
  pomodoro: (action) => invoke(IPC.settingsPomodoro, { action }),
  onConfigChanged: (cb) => subscribe(IPC.settingsConfigChanged, cb)
}

contextBridge.exposeInMainWorld('settingsApi', api)
