// Công tắc --deskpet-cleanup mà trình gỡ NSIS truyền cho DeskPet.exe (build/installer.nsh).
import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({}))
const { allChosen, parseCleanupArg } = await import('../src/main/dataCleanup')

describe('parseCleanupArg', () => {
  it('không có công tắc: chạy app bình thường', () => {
    expect(parseCleanupArg(['DeskPet.exe'])).toBeNull()
  })

  it('đọc đúng định dạng trình gỡ ghi (có dấu phẩy cuối)', () => {
    expect(parseCleanupArg(['DeskPet.exe', '--deskpet-cleanup=characters,cache,'])).toEqual({
      characters: true,
      reminders: false,
      settings: false,
      cache: true
    })
  })

  it('bỏ qua tên lạ, không bao giờ coi là chọn hết', () => {
    const c = parseCleanupArg(['--deskpet-cleanup=everything,reminders'])
    expect(c).toEqual({ characters: false, reminders: true, settings: false, cache: false })
    expect(allChosen(c!)).toBe(false)
  })

  it('đủ 4 mục', () => {
    expect(allChosen(parseCleanupArg(['--deskpet-cleanup=characters,reminders,settings,cache,'])!)).toBe(true)
  })
})
