import { BellRing, Footprints, Heart, MessageCircleHeart, Palette, PawPrint, Shapes } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import styles from './App.module.css'
import { TitleBar } from './components/layout/TitleBar'
import { ChibiFace, Tabs, ToastProvider, type TabItem } from './components/ui'
import { AboutPage } from './pages/AboutPage'
import { AppearancePage } from './pages/AppearancePage'
import { BehaviorPage } from './pages/BehaviorPage'
import { CharactersPage } from './pages/CharactersPage'
import { DialoguePage } from './pages/DialoguePage'
import { PlaygroundPage } from './pages/PlaygroundPage'
import { RemindersPage } from './pages/RemindersPage'
import { useTheme } from './theme/theme'
import { useConfig } from './useConfig'

type PageId = 'characters' | 'dialogue' | 'reminders' | 'behavior' | 'appearance' | 'about' | 'playground'

const ICON_SIZE = 18

const TABS: TabItem<PageId>[] = [
  { id: 'characters', label: 'Nhân vật', icon: <PawPrint size={ICON_SIZE} aria-hidden="true" /> },
  { id: 'dialogue', label: 'Lời thoại', icon: <MessageCircleHeart size={ICON_SIZE} aria-hidden="true" /> },
  { id: 'reminders', label: 'Nhắc việc', icon: <BellRing size={ICON_SIZE} aria-hidden="true" /> },
  { id: 'behavior', label: 'Hành vi', icon: <Footprints size={ICON_SIZE} aria-hidden="true" /> },
  { id: 'appearance', label: 'Giao diện', icon: <Palette size={ICON_SIZE} aria-hidden="true" /> },
  { id: 'about', label: 'Giới thiệu', icon: <Heart size={ICON_SIZE} aria-hidden="true" /> },
  // Trang xem mọi component ở cả hai chế độ sáng/tối: chỉ có khi chạy dev.
  ...(import.meta.env.DEV
    ? [{ id: 'playground', label: 'Playground', icon: <Shapes size={ICON_SIZE} aria-hidden="true" /> } satisfies TabItem<PageId>]
    : [])
]

export function App(): React.JSX.Element {
  const { config, appInfo } = useConfig()
  const [page, setPage] = useState<PageId>('characters')

  useTheme(config?.settings.themeMode ?? 'system', config?.settings.themeAccent ?? 'pink')

  if (!config) {
    return (
      <div className={styles.loading}>
        <ChibiFace size={72} mood="sleepy" />
        <p>Đang tải…</p>
      </div>
    )
  }

  const pages: Record<PageId, ReactNode> = {
    characters: <CharactersPage config={config} />,
    dialogue: <DialoguePage config={config} />,
    reminders: <RemindersPage config={config} />,
    behavior: <BehaviorPage config={config} appInfo={appInfo} />,
    appearance: <AppearancePage settings={config.settings} />,
    about: <AboutPage appInfo={appInfo} />,
    playground: <PlaygroundPage />
  }

  return (
    <ToastProvider>
      <div className={styles.shell}>
        <TitleBar version={appInfo?.version ?? null} />
        <Tabs<PageId> items={TABS} value={page} onChange={setPage} label="Mục cài đặt" idPrefix="settings" />
        <main id="settings-panel" role="tabpanel" aria-labelledby={`settings-tab-${page}`} className={styles.content}>
          {pages[page]}
        </main>
      </div>
    </ToastProvider>
  )
}
