import { useState } from 'react'
import { CharactersPage } from './pages/CharactersPage'
import { DialoguePage } from './pages/DialoguePage'
import { GeneralPage } from './pages/GeneralPage'
import { RemindersPage } from './pages/RemindersPage'
import { useConfig } from './useConfig'

type PageId = 'characters' | 'dialogue' | 'reminders' | 'general'

const PAGES: { id: PageId; label: string; hint: string }[] = [
  { id: 'characters', label: 'Nhân vật', hint: 'Ảnh, kích thước, hướng' },
  { id: 'dialogue', label: 'Lời thoại', hint: 'Câu nói, bong bóng' },
  { id: 'reminders', label: 'Nhắc việc', hint: 'Lịch nhắc, pomodoro' },
  { id: 'general', label: 'Cài đặt chung', hint: 'Hành vi, Không làm phiền' }
]

export function App(): React.JSX.Element {
  const { config, appInfo } = useConfig()
  const [page, setPage] = useState<PageId>('characters')

  if (!config) return <div className="loading">Đang tải…</div>

  return (
    <div className="layout">
      <aside className="sidebar">
        <header className="brand">
          <h1>DeskPet</h1>
          {appInfo && <span className="version">v{appInfo.version}</span>}
        </header>
        <nav className="nav" aria-label="Mục cài đặt">
          {PAGES.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`nav-item${page === p.id ? ' selected' : ''}`}
              aria-current={page === p.id ? 'page' : undefined}
              onClick={() => setPage(p.id)}
            >
              <span className="nav-label">{p.label}</span>
              <span className="nav-hint">{p.hint}</span>
            </button>
          ))}
        </nav>
      </aside>

      <main className="content">
        {page === 'characters' && <CharactersPage config={config} />}
        {page === 'dialogue' && <DialoguePage config={config} />}
        {page === 'reminders' && <RemindersPage config={config} />}
        {page === 'general' && <GeneralPage config={config} appInfo={appInfo} />}
      </main>
    </div>
  )
}
