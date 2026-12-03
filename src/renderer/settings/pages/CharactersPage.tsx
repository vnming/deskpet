import { useEffect, useState } from 'react'
import { MAX_SHOWN_CHARACTERS } from '../../../shared/constants'
import type { AppConfig } from '../../../shared/types'
import { CharacterDetail } from '../components/CharacterDetail'
import { CharacterList } from '../components/CharacterList'
import { Notice } from '../components/Notice'

export function CharactersPage({ config }: { config: AppConfig }): React.JSX.Element {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)

  // Giữ lựa chọn hợp lệ: mặc định chọn nhân vật đang dùng.
  useEffect(() => {
    if (!selectedId || !config.characters.some((c) => c.id === selectedId)) {
      setSelectedId(config.shownCharacterIds[0] ?? config.characters[0]?.id ?? null)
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

  const selected = config.characters.find((c) => c.id === selectedId) ?? null

  return (
    <>
      <header className="page-header">
        <h2>Nhân vật</h2>
        <p className="muted">Import ảnh PNG, WebP hoặc GIF có nền trong suốt, rồi chỉnh cỡ và hướng.</p>
      </header>
      {error && <Notice message={error} onClose={() => setError(null)} />}
      <div className="characters-page">
        <section className="card list-card">
          <CharacterList
            characters={config.characters}
            shownIds={config.shownCharacterIds}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onImport={() => void handleImport()}
            importing={importing}
          />
        </section>
        <div>
          {selected ? (
            <CharacterDetail
              key={selected.id}
              character={selected}
              isShown={config.shownCharacterIds.includes(selected.id)}
              isPrimary={config.shownCharacterIds[0] === selected.id}
              canShowMore={config.shownCharacterIds.length < MAX_SHOWN_CHARACTERS}
              petVisible={config.settings.petVisible}
              onError={setError}
            />
          ) : (
            <section className="card empty">
              <h3>Chưa có nhân vật</h3>
              <p>Import một ảnh có nền trong suốt để bắt đầu.</p>
              <button type="button" className="button primary" onClick={() => void handleImport()} disabled={importing}>
                Import ảnh…
              </button>
            </section>
          )}
        </div>
      </div>
    </>
  )
}
