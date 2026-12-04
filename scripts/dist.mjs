// Đóng gói bộ cài: tên file mang nhãn phiên bản, vd. dist/DeskPet-Setup-v0.3.exe.
// Dùng: node scripts/dist.mjs [nsis|dir]   (cần chạy `npm run build` trước, xem package.json)
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { versionLabel } from '../src/shared/version.ts'

const target = process.argv[2] === 'dir' ? 'dir' : 'nsis'
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const cli = createRequire(import.meta.url).resolve('electron-builder/cli.js')

const result = spawnSync(
  process.execPath,
  [cli, '--win', target, '--x64', `-c.nsis.artifactName=DeskPet-Setup-${versionLabel(version)}.\${ext}`],
  { stdio: 'inherit' }
)
process.exit(result.status ?? 1)
