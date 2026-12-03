// Preload giả cho harness chụp Settings: cùng chữ ký với SettingsApi (src/shared/api.ts), trạng thái giữ trong bộ nhớ.
const { contextBridge, ipcRenderer } = require('electron')

const fixture = ipcRenderer.sendSync('shot:fixture')
const config = fixture.config
const listeners = new Set()
let nextId = 100

const clone = (value) => JSON.parse(JSON.stringify(value))

function emit() {
  const snapshot = clone(config)
  for (const cb of listeners) {
    try {
      cb(snapshot)
    } catch (err) {
      console.error('[mock] listener lỗi', err)
    }
  }
}

function findCharacter(id) {
  const found = config.characters.find((c) => c.id === id)
  if (!found) throw new Error(`Không có nhân vật ${id}`)
  return found
}

const api = {
  getConfig: async () => clone(config),
  getAppInfo: async () => clone(fixture.appInfo),
  getLedgeStatus: async () => clone(fixture.ledge),
  importCharacter: async () => ({ ok: false, canceled: true }),
  importCharacterFile: async () => ({ ok: false, canceled: true }),
  // Gửi ảnh đã bỏ nền về harness để ghi ra thư mục ảnh chụp (kiểm tra kết quả thật).
  saveProcessedImage: async (id, png) => {
    const file = ipcRenderer.sendSync('shot:save-image', { id, png })
    return { ok: false, error: 'Bản chụp thử: đã ghi ' + file }
  },
  restoreOriginalImage: async () => ({ ok: false, error: 'mock' }),
  uninstall: async (choices) => ({ ok: false, error: 'mock ' + JSON.stringify(choices) }),
  removeCharacter: async (id) => {
    config.characters = config.characters.filter((c) => c.id !== id)
    config.shownCharacterIds = config.shownCharacterIds.filter((s) => s !== id)
    emit()
  },
  setShown: async (id, shown) => {
    findCharacter(id)
    const without = config.shownCharacterIds.filter((s) => s !== id)
    if (shown) {
      if (without.length >= 5) return false
      config.shownCharacterIds = [...without, id]
    } else {
      config.shownCharacterIds = without
    }
    emit()
    return true
  },
  makePrimary: async (id) => {
    config.shownCharacterIds = [id, ...config.shownCharacterIds.filter((s) => s !== id)]
    emit()
  },
  updateCharacter: async (id, patch) => {
    const character = findCharacter(id)
    const { dialogue, ...rest } = patch
    Object.assign(character, rest)
    if (dialogue) Object.assign(character.dialogue, dialogue)
    emit()
    return clone(character)
  },
  previewScale: () => undefined,
  updateSettings: async (patch) => {
    const { bubble, pomodoro, ...rest } = patch
    Object.assign(config.settings, rest)
    if (bubble) Object.assign(config.settings.bubble, bubble)
    if (pomodoro) Object.assign(config.settings.pomodoro, pomodoro)
    emit()
    return clone(config.settings)
  },
  previewSpeech: async () => true,
  saveReminder: async (id, input) => {
    let saved
    if (id) {
      saved = config.reminders.find((r) => r.id === id)
      if (!saved) throw new Error(`Không có lời nhắc ${id}`)
      Object.assign(saved, input)
    } else {
      saved = { id: `r${nextId++}`, ...input, createdAt: Date.now(), lastFiredAt: null, snoozedUntil: null }
      config.reminders.push(saved)
    }
    emit()
    return clone(saved)
  },
  deleteReminder: async (id) => {
    config.reminders = config.reminders.filter((r) => r.id !== id)
    emit()
  },
  testReminder: async () => undefined,
  pomodoro: async (action) => {
    if (action === 'stop') config.pomodoro = null
    else {
      const now = Date.now()
      config.pomodoro = { phase: 'work', startedAt: now, endsAt: now + config.settings.pomodoro.workMinutes * 60_000, completedWork: 0 }
    }
    emit()
  },
  onConfigChanged: (cb) => {
    listeners.add(cb)
    return () => listeners.delete(cb)
  }
}

contextBridge.exposeInMainWorld('settingsApi', api)
