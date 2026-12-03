import { PawPrint } from 'lucide-react'
import { useEffect, useState } from 'react'
import { MAX_SHOWN_CHARACTERS } from '../../../shared/constants'
import type { ImportResult } from '../../../shared/ipc'
import type { AppConfig } from '../../../shared/types'
import { CharacterDetail } from '../components/CharacterDetail'
import { CharacterList } from '../components/CharacterList'
import { DropZone } from '../components/DropZone'
import { Page } from '../components/layout/Page'
import { Card, EmptyState, useToast } from '../components/ui'
import styles from './CharactersPage.module.css'

export function CharactersPage({ config }: { config: AppConfig }): React.JSX.Element {
  const toast = useToast()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)

  // Giữ lựa chọn hợp lệ: mặc định chọn nhân vật đang dùng.
  useEffect(() => {
    if (!selectedId || !config.characters.some((c) => c.id === selectedId)) {
      setSelectedId(config.shownCharacterIds[0] ?? config.characters[0]?.id ?? null)
    }
  }, [config, selectedId])

  // Thả file ra ngoài khung thả thì Electron sẽ điều hướng sang file: chặn trong lúc đang ở trang này.
  useEffect(() => {
    const block = (event: DragEvent): void => {
      if (event.dataTransfer && Array.from(event.dataTransfer.types).includes('Files')) event.preventDefault()
    }
    window.addEventListener('dragover', block)
    window.addEventListener('drop', block)
    return () => {
      window.removeEventListener('dragover', block)
      window.removeEventListener('drop', block)
    }
  }, [])

  function finishImport(result: ImportResult): void {
    if (result.ok) {
      setSelectedId(result.character.id)
      toast.show(`Đã thêm "${result.character.name}".`, 'success')
    } else if (!result.canceled) {
      toast.show(result.error, 'danger')
    }
  }

  async function runImport(task: () => Promise<ImportResult>): Promise<void> {
    setImporting(true)
    try {
      finishImport(await task())
    } catch {
      toast.show('Import thất bại. Thử lại với ảnh khác.', 'danger')
    } finally {
      setImporting(false)
    }
  }

  const pick = (): Promise<void> => runImport(() => window.settingsApi.importCharacter())
  const dropFile = (file: File): Promise<void> => runImport(() => window.settingsApi.importCharacterFile(file))
  const dropZone = (compact: boolean): React.JSX.Element => (
    <DropZone
      compact={compact}
      busy={importing}
      onPick={() => void pick()}
      onFile={(file) => void dropFile(file)}
      onReject={(message) => toast.show(message, 'warning')}
    />
  )

  const selected = config.characters.find((c) => c.id === selectedId) ?? null

  return (
    <Page title="Nhân vật" description="Thả ảnh PNG, WebP hoặc GIF có nền trong suốt, rồi chỉnh cỡ, hướng và điểm neo.">
      {config.characters.length === 0 ? (
        <EmptyState
          title="Chưa có nhân vật"
          description="Import một ảnh có nền trong suốt để bắt đầu."
          action={<div className={styles.emptyDrop}>{dropZone(false)}</div>}
        />
      ) : (
        <div className={styles.layout}>
          <aside className={styles.column}>
            <Card className={styles.listCard} title="Danh sách" icon={<PawPrint size={20} />}>
              <div className={styles.scroll}>
                <CharacterList
                  characters={config.characters}
                  shownIds={config.shownCharacterIds}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                />
              </div>
              {dropZone(true)}
            </Card>
          </aside>
          {selected && (
            <CharacterDetail
              key={selected.id}
              character={selected}
              isShown={config.shownCharacterIds.includes(selected.id)}
              isPrimary={config.shownCharacterIds[0] === selected.id}
              canShowMore={config.shownCharacterIds.length < MAX_SHOWN_CHARACTERS}
              petVisible={config.settings.petVisible}
            />
          )}
        </div>
      )}
    </Page>
  )
}
