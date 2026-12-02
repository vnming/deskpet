// Migrate cấu hình giữa các version. Mỗi bước là hàm thuần v(n) -> v(n+1).
// Thêm version mới: tăng CONFIG_VERSION trong schema.ts và thêm một bước vào MIGRATIONS.
import { CONFIG_VERSION, isRecord } from './schema'

type RawConfig = Record<string, unknown>
type Migration = (input: RawConfig) => RawConfig

/** MIGRATIONS[n] chuyển dữ liệu từ version n lên n+1. */
const MIGRATIONS: Record<number, Migration> = {
  // v0: chưa có cấu hình hoặc file cũ không có trường version.
  0: (input) => ({ ...input, version: 1 }),
  // v1 -> v2: một nhân vật active -> danh sách nhân vật đang hiện (hỗ trợ nhiều nhân vật cùng lúc).
  1: (input) => {
    const { activeCharacterId, ...rest } = input
    let shown: string[] = []
    if (typeof activeCharacterId === 'string') shown = [activeCharacterId]
    else if (Array.isArray(input.characters)) {
      // v1 mặc định hiện nhân vật đầu tiên khi chưa chọn.
      const first: unknown = input.characters[0]
      if (isRecord(first) && typeof first.id === 'string') shown = [first.id]
    }
    return { ...rest, shownCharacterIds: shown }
  }
}

export interface MigrateResult {
  data: RawConfig
  fromVersion: number
  /** true nếu dữ liệu đến từ version mới hơn app (người dùng hạ cấp app). */
  fromFuture: boolean
}

export function readVersion(raw: RawConfig): number {
  const v = raw.version
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : 0
}

export function migrate(raw: unknown): MigrateResult {
  let data: RawConfig = isRecord(raw) ? { ...raw } : {}
  const fromVersion = readVersion(data)

  if (fromVersion > CONFIG_VERSION) {
    // Không biết cách hạ cấp: giữ nguyên, normalize sẽ bỏ các trường lạ.
    return { data, fromVersion, fromFuture: true }
  }

  for (let v = fromVersion; v < CONFIG_VERSION; v++) {
    const step = MIGRATIONS[v]
    if (!step) throw new Error(`Thiếu migration từ version ${v} lên ${v + 1}`)
    data = step(data)
    data.version = v + 1
  }
  return { data, fromVersion, fromFuture: false }
}
