import { useEffect, useState } from 'react'
import { BehaviorSettings } from './components/BehaviorSettings'
import { CharacterDetail } from './components/CharacterDetail'
import { CharacterList } from './components/CharacterList'
import { GeneralSettings } from './components/GeneralSettings'
import { useConfig } from './useConfig'

export function App(): React.JSX.Element {
  const { config, appInfo } = useConfig()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)

  // Giữ lựa chọn hợp lệ: mặc định chọn nhân vật đang hiện.
  useEffect(() => {
    if (!config) return
    if (!selectedId || !config.characters.some((c) => c.id === selectedId)) {
      setSelectedId(config.activeCharacterId ?? config.characters[0]?.id ?? null)
    }
  }, [config, selectedId])

  async function handleImport(): Promise<void> {
    setError(null)
    setImporting(true)
    try {
      const result = await window.settingsApi.importCharacter()
      if (result.ok) setSelectedId(result.character.id)
      else if (!result.canceled) setError(result.error)
    } catch {
      setError('Import thất bại. Thử lại với ảnh khác.')
    } finally {
      setImporting(false)
    }
  }

  if (!config) return <div className="loading">Đang tải…</div>

  const selected = config.characters.find((c) => c.id === selectedId) ?? null

  return (
    <div className="layout">
      <aside className="sidebar">
        <header className="brand">
          <h1>DeskPet</h1>
          {appInfo && <span className="version">v{appInfo.version}</span>}
        </header>
        <CharacterList
          characters={config.characters}
          activeId={config.activeCharacterId}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onImport={() => void handleImport()}
          importing={importing}
        />
      </aside>

      <main className="content">
        {error && (
          <div className="notice notice-error" role="alert">
            <span>{error}</span>
            <button type="button" className="link-button" onClick={() => setError(null)}>
              Đóng
            </button>
          </div>
        )}

        {selected ? (
          <CharacterDetail
            key={selected.id}
            character={selected}
            isActive={selected.id === config.activeCharacterId}
            petVisible={config.settings.petVisible}
            onError={setError}
          />
        ) : (
          <section className="card empty">
            <h2>Chưa có nhân vật</h2>
            <p>Import một ảnh PNG, WebP hoặc GIF có nền trong suốt để bắt đầu.</p>
            <button type="button" className="button primary" onClick={() => void handleImport()} disabled={importing}>
              Import ảnh…
            </button>
          </section>
        )}

        <BehaviorSettings settings={config.settings} />
        <GeneralSettings settings={config.settings} appInfo={appInfo} />
      </main>
    </div>
  )
}
