// Chụp ảnh cửa sổ Settings bằng tiến trình Electron riêng, KHÔNG dùng chuột/phím hệ điều hành và không chụp màn hình thật:
// renderer đã build (out/renderer/settings) chạy với preload giả, mọi thao tác là DOM .click() bên trong cửa sổ,
// ảnh lấy từ webContents.capturePage(). userData trỏ vào thư mục tạm nên không đụng cấu hình/app DeskPet thật.
//
//   npm run build && npm run shots -- [--out DIR] [--tabs a,b] [--modes light,dark] [--sizes 720x520,920x640]
//                                     [--accent pink|lavender|sky|mint|peach] [--wait MS] [--scroll PX] [--eval JS] [--show]
const { app, BrowserWindow, ipcMain, net, protocol } = require('electron')
const { existsSync, mkdirSync, mkdtempSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const { createFixture } = require('./shot/fixture.cjs')

const ROOT = resolve(__dirname, '..')
const DEFAULT_OUT = 'C:\\Users\\MINH\\AppData\\Local\\Temp\\claude\\6b5db9eec7ddc528\\6de6f7c5-e48a-421c-b133-be79ad45837c\\scratchpad\\shots'
const ALL_ACCENTS = ['pink', 'lavender', 'sky', 'mint', 'peach']
const ASSET_SCHEME = 'deskpet-asset'

function parseArgs(argv) {
  const args = { out: DEFAULT_OUT, tabs: null, modes: ['light', 'dark'], sizes: ['720x520', '920x640'], accent: null, wait: 500, show: false }
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i]
    const value = argv[i + 1]
    const list = () => value.split(',').map((s) => s.trim()).filter(Boolean)
    if (key === '--out') (args.out = value), i++
    else if (key === '--tabs') (args.tabs = list()), i++
    else if (key === '--modes') (args.modes = list()), i++
    else if (key === '--sizes') (args.sizes = list()), i++
    else if (key === '--accent') (args.accent = value), i++
    else if (key === '--wait') (args.wait = Number(value)), i++
    else if (key === '--show') args.show = true
    else if (key === '--eval') (args.evalCode = value), i++
    else if (key === '--scroll') (args.scroll = Number(value)), i++
  }
  for (const mode of args.modes) if (mode !== 'light' && mode !== 'dark') throw new Error(`--modes chỉ nhận light/dark, nhận được "${mode}"`)
  if (args.accent && !ALL_ACCENTS.includes(args.accent)) throw new Error(`--accent phải là một trong ${ALL_ACCENTS.join(', ')}`)
  for (const size of args.sizes) if (!/^\d+x\d+$/.test(size)) throw new Error(`--sizes sai định dạng "${size}" (ví dụ 720x520)`)
  return args
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Phải gọi trước khi app ready.
protocol.registerSchemesAsPrivileged([
  { scheme: ASSET_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
])

/** Script chạy trong trang: thu thập cảnh báo bố cục + trạng thái font. */
const CHECK_SCRIPT = `(() => {
  const describe = (el) => {
    const cls = typeof el.className === 'string' ? el.className.split(/\\s+/).filter(Boolean).slice(0, 2).join('.') : ''
    const text = (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 30)
    return el.tagName.toLowerCase() + (cls ? '.' + cls : '') + (text ? ' "' + text + '"' : '')
  }
  const root = document.documentElement
  const panel = document.querySelector('#settings-panel')
  const warnings = []
  if (root.scrollWidth > root.clientWidth) warnings.push('trang cuộn ngang: scrollWidth ' + root.scrollWidth + ' > clientWidth ' + root.clientWidth)
  if (panel && panel.scrollWidth > panel.clientWidth) warnings.push('vùng nội dung cuộn ngang: scrollWidth ' + panel.scrollWidth + ' > clientWidth ' + panel.clientWidth)

  const width = window.innerWidth
  const height = window.innerHeight
  const all = Array.from(document.body.querySelectorAll('*'))
  const clippedByAncestor = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (getComputedStyle(p).overflowX !== 'visible') return true
    }
    return false
  }
  const escaped = []
  const innerScroll = []
  for (const el of all) {
    const style = getComputedStyle(el)
    if (style.display === 'none' || style.visibility === 'hidden') continue
    const rect = el.getBoundingClientRect()
    if (rect.width <= 1 || rect.height <= 1) continue
    if (style.position !== 'fixed' && !clippedByAncestor(el) && (rect.right > width + 1 || rect.left < -1)) escaped.push(describe(el))
    if (el !== panel && style.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) innerScroll.push(describe(el) + ' (' + el.scrollWidth + '>' + el.clientWidth + ')')
  }
  if (escaped.length) warnings.push('tràn ngang ra ngoài cửa sổ (' + escaped.length + '): ' + escaped.slice(0, 4).join(' | '))
  if (innerScroll.length) warnings.push('vùng con cuộn ngang (' + innerScroll.length + '): ' + innerScroll.slice(0, 4).join(' | '))

  const covers = (range, code) =>
    range.split(',').some((part) => {
      const [a, b] = part.trim().replace(/^U\+/i, '').split('-').map((h) => parseInt(h, 16))
      return code >= a && code <= (b ?? a)
    })
  const vi = 'ắ ằ ẳ ẵ ặ ơ ư đ'
  const loaded = Array.from(document.fonts).filter((f) => f.status === 'loaded')
  const info = {
    theme: root.dataset.theme + '/' + root.dataset.accent,
    fontFamily: getComputedStyle(document.body).fontFamily,
    nunito700: document.fonts.check('700 16px Nunito'),
    nunitoVietnamese: document.fonts.check('400 16px Nunito', vi),
    loadedFaces: loaded.length,
    loadedVietnamese: loaded.some((f) => /nunito/i.test(f.family) && covers(f.unicodeRange, 0x1eaf)),
    viewport: width + 'x' + height,
    panelOverflowY: panel ? panel.scrollHeight - panel.clientHeight : null,
    hasPanel: !!panel
  }
  return { warnings, info }
})()`

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const indexHtml = join(ROOT, 'out', 'renderer', 'settings', 'index.html')
  if (!existsSync(indexHtml)) throw new Error(`Chưa có ${indexHtml}. Chạy "npm run build" trước.`)
  mkdirSync(args.out, { recursive: true })

  const tmpDir = mkdtempSync(join(tmpdir(), 'deskpet-shots-'))
  app.setPath('userData', join(tmpDir, 'userData'))
  const fixture = createFixture(ROOT, tmpDir)
  ipcMain.on('shot:save-image', (event, { id, png }) => {
    const file = join(args.out, 'processed-' + id + '.png')
    writeFileSync(file, Buffer.from(png))
    event.returnValue = file
  })
  ipcMain.on('shot:fixture', (event) => {
    event.returnValue = fixture
  })

  const petFile = join(ROOT, 'resources', 'default-pet.png')
  const sheetFile = join(tmpDir, 'sheet.png')
  protocol.handle(ASSET_SCHEME, (request) => {
    const url = new URL(request.url)
    const path = decodeURIComponent(url.pathname)
    const file = path.endsWith('sheet.png') ? sheetFile : path.endsWith('withbg.png') ? join(tmpDir, 'withbg.png') : path.endsWith('withbg.gif') ? join(tmpDir, 'withbg.gif') : petFile
    return net.fetch(pathToFileURL(file).toString()).then((res) => {
      const headers = new Headers(res.headers)
      headers.set('Access-Control-Allow-Origin', '*')
      return new Response(res.body, { status: 200, headers })
    })
  })

  const results = []
  let fontReported = false

  for (const size of args.sizes) {
    const [width, height] = size.split('x').map(Number)
    const messages = []
    const win = new BrowserWindow({
      width,
      height,
      useContentSize: true,
      show: args.show,
      frame: false,
      resizable: false,
      skipTaskbar: true,
      backgroundColor: '#ffffff',
      webPreferences: {
        preload: join(__dirname, 'shot', 'preload-mock.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false,
        // Cửa sổ ẩn không vẽ lại kịp (ảnh chụp bị trễ một trạng thái); vẽ offscreen thì luôn có khung hình mới nhất.
        offscreen: !args.show
      }
    })
    win.setMenu(null)
    win.webContents.on('console-message', (event) => {
      const lvl = event.level
      const text = event.message
      if (lvl === 'error' || lvl === 'warning') messages.push(`${lvl}: ${String(text).slice(0, 200)}`)
    })
    win.webContents.on('render-process-gone', (_e, details) => messages.push(`render-process-gone: ${details.reason}`))
    win.webContents.on('preload-error', (_e, path, error) => messages.push(`preload-error ${path}: ${error.message}`))

    await win.loadFile(indexHtml)
    const run = (code) => win.webContents.executeJavaScript(code)

    // Chờ renderer tải xong cấu hình (thanh tab xuất hiện).
    for (let i = 0; i < 100; i++) {
      if (await run(`!!document.querySelector('[role=tab]')`)) break
      await sleep(100)
    }
    const tabIds = await run(`Array.from(document.querySelectorAll('[role=tab]')).map((t) => t.id.replace('settings-tab-', ''))`)
    if (tabIds.length === 0) throw new Error('Không thấy thanh tab sau 10 giây (renderer lỗi? xem log bên dưới).\n' + messages.join('\n'))
    const tabs = args.tabs ?? tabIds

    // [chế độ, accent, hậu tố tên file, chỉ các tab]
    const laps = []
    for (const mode of args.modes) {
      laps.push({ mode, accent: args.accent ?? 'pink', suffix: '', only: null })
      if (!args.accent && tabs.includes('appearance')) laps.push({ mode, accent: 'lavender', suffix: '-lavender', only: ['appearance'] })
    }

    for (const lap of laps) {
      await run(`window.settingsApi.updateSettings({ themeMode: '${lap.mode}', themeAccent: '${lap.accent}' })`)
      await sleep(250)
      for (const tab of tabs) {
        if (lap.only && !lap.only.includes(tab)) continue
        if (!tabIds.includes(tab)) {
          results.push({ file: `${size}-${lap.mode}-${tab}${lap.suffix}.png`, warnings: [`bỏ qua: không có tab "${tab}"`] })
          continue
        }
        messages.length = 0
        await run(`document.querySelector('#settings-tab-${tab}').click()`)
        await sleep(args.wait)
        if (args.evalCode) {
          await run(args.evalCode)
          await sleep(400)
        }
        if (args.scroll) {
          await run(`document.getElementById('settings-panel').scrollTop = ${args.scroll}`)
          await sleep(150)
        }
        await run('document.fonts.ready.then(() => true)')
        const { warnings, info } = await run(CHECK_SCRIPT)
        const expectedTheme = `${lap.mode}/${lap.accent}`
        if (info.theme !== expectedTheme) warnings.push(`theme không khớp: có ${info.theme}, cần ${expectedTheme}`)
        if (!fontReported) {
          fontReported = true
          console.log(`Font: body = ${info.fontFamily}`)
          console.log(`  document.fonts.check('700 16px Nunito') = ${info.nunito700}`)
          console.log(`  check Nunito với "ắ ằ ẳ ẵ ặ ơ ư đ" = ${info.nunitoVietnamese}; số face đã tải = ${info.loadedFaces}; subset vietnamese đã tải = ${info.loadedVietnamese}`)
        }
        if (!info.nunito700) warnings.push('font Nunito 700 chưa tải')
        if (!info.loadedVietnamese) warnings.push('subset vietnamese của Nunito chưa tải (dấu tiếng Việt có thể rơi về font khác)')
        if (!info.hasPanel) warnings.push('không thấy main#settings-panel')
        for (const m of messages) warnings.push(`renderer ${m}`)

        win.webContents.invalidate()
        await sleep(150)
        const image = await win.webContents.capturePage()
        const file = `${size}-${lap.mode}-${tab}${lap.suffix}.png`
        if (image.isEmpty()) warnings.push('ảnh chụp rỗng (cửa sổ ẩn không paint? thử --show)')
        else writeFileSync(join(args.out, file), image.toPNG())
        results.push({ file, warnings, scrollY: info.panelOverflowY })
      }
    }
    win.destroy()
  }

  console.log(`\nẢnh lưu trong: ${args.out}`)
  console.log('Tổng kết:')
  let warned = 0
  for (const r of results) {
    console.log(`  ${r.warnings.length ? '!' : 'ok'}  ${r.file}${r.scrollY > 0 ? `  (cuộn dọc ${r.scrollY}px)` : ''}`)
    for (const w of r.warnings) console.log(`        - ${w}`)
    if (r.warnings.length) warned++
  }
  console.log(`${results.length} ảnh, ${warned} ảnh có cảnh báo.`)
}

// Đóng cửa sổ chụp xong cỡ này không được làm app thoát trước khi chụp cỡ tiếp theo.
app.on('window-all-closed', () => {})

app.whenReady().then(async () => {
  const watchdog = setTimeout(() => {
    console.error('Harness quá 180 giây, dừng.')
    app.exit(2)
  }, 180_000)
  try {
    await main()
    clearTimeout(watchdog)
    app.exit(0)
  } catch (err) {
    console.error('Harness lỗi:', err instanceof Error ? err.message : err)
    clearTimeout(watchdog)
    app.exit(1)
  }
})
