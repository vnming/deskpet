// Chạy Vitest với thư mục làm việc có ký tự ổ đĩa viết hoa.
// Lý do: trên Windows, nếu terminal mở ở "c:\..." (VS Code hay làm vậy), Vitest nạp module
// hai lần (c: và C:) và báo lỗi "failed to find the current suite".
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const upperDrive = (p) => p.replace(/^[a-z]:/, (drive) => drive.toUpperCase())
const vitestBin = upperDrive(join(dirname(require.resolve('vitest/package.json')), 'vitest.mjs'))
const cwd = upperDrive(process.cwd())

const result = spawnSync(process.execPath, [vitestBin, ...process.argv.slice(2)], { cwd, stdio: 'inherit' })
process.exit(result.status ?? 1)
