import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './theme/fonts'
import './theme/tokens.css'
import './theme/base.css'
import { applyTheme } from './theme/theme'

// Đặt theme trước khi vẽ lần đầu (mặc định theo Windows); cài đặt thật được áp lại khi cấu hình tải xong.
applyTheme('system', 'pink')

// Thả file trượt ra ngoài khung thả sẽ khiến Electron điều hướng sang file: chặn ở mọi trang.
for (const type of ['dragover', 'drop'] as const) {
  window.addEventListener(type, (event) => {
    if (event.dataTransfer && Array.from(event.dataTransfer.types).includes('Files')) event.preventDefault()
  })
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>
)
