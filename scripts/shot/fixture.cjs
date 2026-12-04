// Dữ liệu giả cho harness chụp Settings: cấu hình phong phú + ảnh nhân vật sinh sẵn. Chỉ chạy ở tiến trình main của harness.
const { readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const zlib = require('node:zlib')

/** PNG tối thiểu (RGBA 8 bit) để không cần thư viện ảnh. */
function encodePng(width, height, rgba) {
  const table = new Int32Array(256).map((_, n) => {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    return c
  })
  const crc = (buf) => {
    let c = -1
    for (const byte of buf) c = table[(c ^ byte) & 0xff] ^ (c >>> 8)
    return (c ^ -1) >>> 0
  }
  const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length)
    out.writeUInt32BE(data.length, 0)
    out.write(type, 4, 'ascii')
    data.copy(out, 8)
    out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length)
    return out
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 6
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ])
}

/** Sprite sheet 3 khung: tròn nảy lên xuống, mỗi khung một màu. */
function makeSheetPng() {
  const frames = 3
  const size = 80
  const width = size * frames
  const rgba = Buffer.alloc(width * size * 4)
  const colors = [
    [255, 170, 196],
    [190, 170, 255],
    [140, 215, 255]
  ]
  for (let f = 0; f < frames; f++) {
    const cx = f * size + size / 2
    const cy = 46 - (f === 1 ? 6 : 0)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const px = f * size + x
        const dist = Math.hypot(px - cx, y - cy)
        const eye = Math.min(Math.hypot(px - (cx - 10), y - (cy - 4)), Math.hypot(px - (cx + 10), y - (cy - 4)))
        const o = (y * width + px) * 4
        const alpha = Math.max(0, Math.min(1, 28 - dist))
        if (alpha <= 0) continue
        const base = eye < 3.2 ? [70, 40, 70] : colors[f]
        rgba[o] = base[0]
        rgba[o + 1] = base[1]
        rgba[o + 2] = base[2]
        rgba[o + 3] = Math.round(alpha * 255)
      }
    }
  }
  return { png: encodePng(width, size, rgba), width, height: size, frame: size, frames }
}

/** Nhân vật tròn có viền đậm trên nền xanh nhạt hơi nhiễu (giống ảnh JPEG/ảnh chụp lại), để thử "Bỏ nền". */
function makeBackgroundPng() {
  const size = 160
  const rgba = Buffer.alloc(size * size * 4)
  let seed = 7
  const noise = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) % 7) - 3
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      const d = Math.hypot(x - 80, y - 88)
      let c = [200 + noise(), 235 + noise(), 210 + noise()]
      if (d < 54) c = [60, 40, 50]
      if (d < 50) c = [250, 170, 90]
      if (Math.hypot(x - 64, y - 80) < 6 || Math.hypot(x - 96, y - 80) < 6) c = [60, 40, 50]
      rgba[i] = c[0]
      rgba[i + 1] = c[1]
      rgba[i + 2] = c[2]
      rgba[i + 3] = 255
    }
  }
  return { png: encodePng(size, size, rgba), width: size, height: size }
}

/**
 * GIF động 6 khung giống GIF thật: quả bóng nảy trên nền xanh nhạt dither hai tông (xen kẽ ô cờ),
 * mép bóng khử răng cưa pha màu nền. Dùng để thử "Bỏ nền" cho GIF.
 */
function makeGifWithBackground() {
  const W = 120
  const H = 120
  const FRAMES = 6
  const palette = [[200, 235, 210], [250, 170, 90], [60, 40, 50], [255, 255, 255], [130, 138, 130], [186, 224, 199]]
  while (palette.length < 256) palette.push([0, 0, 0])
  const bytes = []
  const u16 = (n) => bytes.push(n & 255, n >> 8)
  bytes.push(...Buffer.from('GIF89a'))
  u16(W)
  u16(H)
  bytes.push(0xf7, 0, 0)
  for (const [r, g, b] of palette) bytes.push(r, g, b)
  bytes.push(0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0)
  for (let f = 0; f < FRAMES; f++) {
    const cy = 40 + (f < FRAMES / 2 ? f : FRAMES - f) * 10
    const px = new Uint8Array(W * H)
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const d = Math.hypot(x - 60, y - cy)
        px[y * W + x] = d < 23 ? 1 : d < 27 ? 2 : d < 28.5 ? 4 : (x + y) % 2 ? 5 : 0
        if (Math.hypot(x - 52, y - (cy - 6)) < 5) px[y * W + x] = 3
      }
    }
    bytes.push(0x21, 0xf9, 4, 0x04, 12, 0, 0, 0) // dispose = 1, không trong suốt, 120 ms
    bytes.push(0x2c)
    u16(0)
    u16(0)
    u16(W)
    u16(H)
    bytes.push(0)
    // LZW mã 9 bit cố định: CLEAR sau mỗi 254 điểm nên bảng mã không lên 10 bit.
    const codes = [256]
    for (let i = 0; i < px.length; i++) {
      if (i > 0 && i % 254 === 0) codes.push(256)
      codes.push(px[i])
    }
    codes.push(257)
    const data = []
    let acc = 0
    let nbits = 0
    for (const c of codes) {
      acc |= c << nbits
      nbits += 9
      while (nbits >= 8) {
        data.push(acc & 255)
        acc >>= 8
        nbits -= 8
      }
    }
    if (nbits > 0) data.push(acc & 255)
    bytes.push(8)
    for (let i = 0; i < data.length; i += 255) {
      const block = data.slice(i, i + 255)
      bytes.push(block.length, ...block)
    }
    bytes.push(0)
  }
  bytes.push(0x3b)
  return { gif: Buffer.from(bytes), width: W, height: H }
}

function pngSize(file) {
  const buf = readFileSync(file)
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }
}

const DIALOGUE = {
  idle: ['Hôm nay bạn thế nào?', 'Nhớ uống nước nhé!', 'Ngồi thẳng lưng nào~', 'Nghỉ mắt 20 giây đi bạn ơi.'],
  click: ['Ơ, gì thế?', 'Hihi, nhột quá!', 'Bạn gọi mình à?'],
  drag: ['Á á, thả mình xuống!', 'Chóng mặt quá!'],
  morning: ['Chào buổi sáng! Chúc bạn một ngày tốt lành.', 'Dậy rồi à? Cùng bắt đầu ngày mới nào!']
}

/** Trả {config, appInfo, ledge, sheetPath} và ghi ảnh sheet vào thư mục tạm. */
function createFixture(rootDir, tmpDir) {
  const petPath = join(rootDir, 'resources', 'default-pet.png')
  const pet = pngSize(petPath)
  const sheet = makeSheetPng()
  const sheetPath = join(tmpDir, 'sheet.png')
  writeFileSync(sheetPath, sheet.png)
  const withBg = makeBackgroundPng()
  writeFileSync(join(tmpDir, 'withbg.png'), withBg.png)
  const gif = makeGifWithBackground()
  writeFileSync(join(tmpDir, 'withbg.gif'), gif.gif)

  const now = Date.now()
  const character = (id, name, imageFile, extra) => ({
    id,
    name,
    imageFile,
    originalImageFile: null,
    naturalWidth: pet.width,
    naturalHeight: pet.height,
    scale: 1,
    flipped: false,
    anchor: { x: 0.5, y: 1 },
    position: null,
    createdAt: now,
    dialogue: structuredClone(DIALOGUE),
    sheet: null,
    ...extra
  })

  const characters = [
    character('cat', 'Mèo Cam', 'sprite.png'),
    character('ball', 'Bé Cam Có Nền', 'withbg.png', { naturalWidth: withBg.width, naturalHeight: withBg.height }),
    character('gif', 'Bóng Nảy GIF', 'withbg.gif', { naturalWidth: gif.width, naturalHeight: gif.height }),
    character('bun', 'Bánh Bao', 'sheet.png', {
      naturalWidth: sheet.width,
      naturalHeight: sheet.height,
      scale: 1.5,
      sheet: { columns: 3, rows: 1, frameCount: 3, fps: 6 }
    }),
    character('dragon', 'Chú Rồng Con Lửa Hồng Rực Rỡ Siêu Dễ Thương Ở Tít Trên Núi', 'sprite.png', {
      scale: 0.5,
      flipped: true,
      anchor: { x: 0.5, y: 0.5 }
    })
  ]

  const reminder = (id, text, extra) => ({
    id,
    text,
    enabled: true,
    repeat: 'daily',
    date: '',
    time: '09:00',
    weekdays: [],
    intervalMinutes: 30,
    sound: true,
    notify: true,
    createdAt: now,
    lastFiredAt: null,
    snoozedUntil: null,
    ...extra
  })

  const config = {
    version: 2,
    shownCharacterIds: ['cat', 'bun'],
    characters,
    settings: {
      themeMode: 'system',
      themeAccent: 'pink',
      autoStart: false,
      petVisible: true,
      wanderEnabled: true,
      walkSpeed: 60,
      sleepAfterMinutes: 5,
      bubble: {
        fontFamily: 'Segoe UI',
        fontSize: 14,
        textColor: '#2b2622',
        backgroundColor: '#fffaf2',
        durationSeconds: 4,
        typingSpeed: 30
      },
      chatIntervalMinutes: 10,
      soundVolume: 0.7,
      pomodoro: { workMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15, cyclesBeforeLongBreak: 4 },
      doNotDisturbUntil: null,
      lastMorningGreeting: null,
      autoHideFullscreen: true,
      walkOnWindows: true,
      autoClimb: true,
      running: false,
      autoFly: true,
      autoFlip: true,
      crossDisplays: true,
      wrapDisplays: true
    },
    reminders: [
      reminder('r1', 'Họp nhóm lúc 9 giờ sáng, nhớ mang laptop.', {
        repeat: 'once',
        date: '2026-12-05',
        time: '09:00'
      }),
      reminder('r2', 'Uống một ly nước nhé!', { repeat: 'daily', time: '10:30', lastFiredAt: now - 3_600_000 }),
      reminder('r3', 'Đứng dậy vươn vai, giãn cơ lưng một chút.', {
        repeat: 'weekly',
        weekdays: [1, 3, 5],
        time: '17:45',
        sound: false
      }),
      reminder('r4', 'Ôn từ vựng tiếng Anh 15 phút.', {
        repeat: 'daily',
        time: '20:00',
        lastFiredAt: now - 600_000,
        snoozedUntil: now + 5 * 60_000
      }),
      reminder('r5', 'Tắt đèn đi ngủ sớm, đừng thức khuya.', { repeat: 'daily', time: '23:00', enabled: false, notify: false })
    ],
    pomodoro: null
  }

  return {
    config,
    appInfo: { version: '0.1.0', autoStartSupported: false, uninstallSupported: true },
    ledge: { enabled: true, windowCount: 4, usableCount: 2, maximizedCount: 1, neededHeadroom: 106 }
  }
}

module.exports = { createFixture, pngSize }
