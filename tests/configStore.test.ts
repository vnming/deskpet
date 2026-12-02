import { describe, expect, it, vi } from 'vitest'
import { ConfigStore, MemoryBackend } from '../src/main/ConfigStore'
import { migrate } from '../src/main/config/migrations'
import { CONFIG_VERSION, normalizeConfig } from '../src/main/config/schema'
import type { CharacterProfile } from '../src/shared/types'

function makeCharacter(overrides: Partial<CharacterProfile> = {}): CharacterProfile {
  return {
    id: 'cat',
    name: 'Mèo Cam',
    imageFile: 'sprite.png',
    naturalWidth: 192,
    naturalHeight: 192,
    scale: 1,
    flipped: false,
    anchor: { x: 0.5, y: 1 },
    position: null,
    createdAt: 1,
    ...overrides
  }
}

describe('migrate', () => {
  it('coi dữ liệu rỗng là version 0 và nâng lên version hiện tại', () => {
    const result = migrate(undefined)
    expect(result.fromVersion).toBe(0)
    expect(result.fromFuture).toBe(false)
    expect(result.data.version).toBe(CONFIG_VERSION)
  })

  it('giữ nguyên dữ liệu đã ở version hiện tại', () => {
    const raw = { version: CONFIG_VERSION, characters: [makeCharacter()] }
    expect(migrate(raw).data).toEqual(raw)
  })

  it('đánh dấu dữ liệu từ version tương lai', () => {
    const result = migrate({ version: CONFIG_VERSION + 5 })
    expect(result.fromFuture).toBe(true)
  })

  it('bỏ qua version không hợp lệ (coi như 0)', () => {
    expect(migrate({ version: 'abc' }).fromVersion).toBe(0)
    expect(migrate({ version: -1 }).fromVersion).toBe(0)
  })
})

describe('normalizeConfig', () => {
  it('trả về cấu hình mặc định khi đầu vào rác', () => {
    const cfg = normalizeConfig('rác')
    expect(cfg).toEqual({
      version: CONFIG_VERSION,
      activeCharacterId: null,
      characters: [],
      settings: { autoStart: false, petVisible: true, wanderEnabled: true, walkSpeed: 60, sleepAfterMinutes: 5 }
    })
  })

  it('giới hạn scale trong khoảng 10%–300%', () => {
    const cfg = normalizeConfig({
      characters: [makeCharacter({ id: 'a', scale: 99 }), makeCharacter({ id: 'b', scale: 0.01 })]
    })
    expect(cfg.characters.map((c) => c.scale)).toEqual([3, 0.1])
  })

  it('loại nhân vật hỏng, giữ nhân vật tốt', () => {
    const cfg = normalizeConfig({
      characters: [makeCharacter({ id: 'good' }), { id: 'bad' }, makeCharacter({ id: 'good' })]
    })
    expect(cfg.characters.map((c) => c.id)).toEqual(['good'])
  })

  it('sửa trường lỗi về mặc định thay vì loại cả nhân vật', () => {
    const broken = { ...makeCharacter(), flipped: 'yes', anchor: { x: 5, y: 1 }, position: 'here' }
    const [character] = normalizeConfig({ characters: [broken] }).characters
    expect(character?.flipped).toBe(false)
    expect(character?.anchor).toEqual({ x: 0.5, y: 1 })
    expect(character?.position).toBeNull()
  })

  it('chọn nhân vật đầu tiên nếu activeCharacterId không tồn tại', () => {
    const cfg = normalizeConfig({ activeCharacterId: 'ghost', characters: [makeCharacter({ id: 'x' })] })
    expect(cfg.activeCharacterId).toBe('x')
  })

  it('điền giá trị mặc định cho settings thiếu trường', () => {
    const cfg = normalizeConfig({ settings: { autoStart: true } })
    expect(cfg.settings).toEqual({
      autoStart: true,
      petVisible: true,
      wanderEnabled: true,
      walkSpeed: 60,
      sleepAfterMinutes: 5
    })
  })
})

describe('ConfigStore', () => {
  it('ghi cấu hình đã chuẩn hoá ngay khi khởi tạo', () => {
    const backend = new MemoryBackend()
    new ConfigStore(backend)
    expect(backend.writes).toBe(1)
    expect((backend.data as { version: number }).version).toBe(CONFIG_VERSION)
  })

  it('không ghi đè cấu hình của version mới hơn', () => {
    const backend = new MemoryBackend({ version: CONFIG_VERSION + 1, futureField: 42 })
    const store = new ConfigStore(backend)
    store.updateSettings({ petVisible: false })
    expect(store.readOnly).toBe(true)
    expect(backend.writes).toBe(0)
    expect(backend.data).toEqual({ version: CONFIG_VERSION + 1, futureField: 42 })
  })

  it('thêm nhân vật, đặt làm active và lưu lại', () => {
    const backend = new MemoryBackend()
    const store = new ConfigStore(backend)
    store.addCharacter(makeCharacter({ id: 'a' }))
    store.addCharacter(makeCharacter({ id: 'b' }), false)
    expect(store.get().activeCharacterId).toBe('a')
    expect(store.get().characters).toHaveLength(2)

    const reloaded = new ConfigStore(new MemoryBackend(backend.data))
    expect(reloaded.get().characters.map((c) => c.id)).toEqual(['a', 'b'])
  })

  it('từ chối id trùng', () => {
    const store = new ConfigStore(new MemoryBackend())
    store.addCharacter(makeCharacter({ id: 'a' }))
    expect(() => store.addCharacter(makeCharacter({ id: 'a' }))).toThrow()
  })

  it('cập nhật nhân vật: clamp scale, cắt tên, bỏ tên rỗng', () => {
    const store = new ConfigStore(new MemoryBackend())
    store.addCharacter(makeCharacter({ id: 'a', name: 'Cũ' }))
    const updated = store.updateCharacter('a', { scale: 10, name: '   ', flipped: true })
    expect(updated.scale).toBe(3)
    expect(updated.name).toBe('Cũ')
    expect(updated.flipped).toBe(true)
    expect(store.updateCharacter('a', { name: 'x'.repeat(100) }).name).toHaveLength(60)
  })

  it('xoá nhân vật active thì chuyển active sang nhân vật còn lại', () => {
    const store = new ConfigStore(new MemoryBackend())
    store.addCharacter(makeCharacter({ id: 'a' }))
    store.addCharacter(makeCharacter({ id: 'b' }))
    expect(store.get().activeCharacterId).toBe('b')
    expect(store.removeCharacter('b')).toBe(true)
    expect(store.get().activeCharacterId).toBe('a')
    expect(store.removeCharacter('a')).toBe(true)
    expect(store.get().activeCharacterId).toBeNull()
    expect(store.removeCharacter('nope')).toBe(false)
  })

  it('setActiveCharacter báo lỗi với id không tồn tại', () => {
    const store = new ConfigStore(new MemoryBackend())
    expect(() => store.setActiveCharacter('ghost')).toThrow()
  })

  it('cập nhật cài đặt: giới hạn tốc độ, bỏ giá trị sai, không ghi khi không đổi', () => {
    const backend = new MemoryBackend()
    const store = new ConfigStore(backend)
    expect(store.updateSettings({ walkSpeed: 9999 }).walkSpeed).toBe(240)
    expect(store.updateSettings({ walkSpeed: 1 }).walkSpeed).toBe(20)
    expect(store.updateSettings({ sleepAfterMinutes: -3 }).sleepAfterMinutes).toBe(5)
    const writes = backend.writes
    store.updateSettings({ wanderEnabled: true })
    expect(backend.writes).toBe(writes)
  })

  it('lưu vị trí nhân vật', () => {
    const store = new ConfigStore(new MemoryBackend())
    store.addCharacter(makeCharacter({ id: 'a' }))
    store.setCharacterPosition('a', { x: 100, y: 200 })
    expect(store.getCharacter('a')?.position).toEqual({ x: 100, y: 200 })
  })

  it('báo listener khi thay đổi và trả về bản sao (không lộ state nội bộ)', () => {
    const store = new ConfigStore(new MemoryBackend())
    const listener = vi.fn()
    const off = store.onChange(listener)
    store.updateSettings({ petVisible: false })
    expect(listener).toHaveBeenCalledTimes(1)
    expect(listener.mock.calls[0]?.[0].settings.petVisible).toBe(false)

    const snapshot = store.get()
    snapshot.settings.petVisible = true
    expect(store.get().settings.petVisible).toBe(false)

    off()
    store.updateSettings({ petVisible: true })
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
