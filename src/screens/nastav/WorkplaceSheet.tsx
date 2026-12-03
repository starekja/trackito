import { useState, type FormEvent } from 'react'
import { BottomSheet } from '../../components/BottomSheet'
import type { Workplace } from '../../db/db'
import { addWorkplace, renameWorkplace, setWorkplaceArchived } from '../../db/catalog'

interface Props {
  /** null = nové pracoviště */
  workplace: Workplace | null
  allWorkplaces: Workplace[]
  onClose: () => void
}

export function WorkplaceSheet({ workplace, allWorkplaces, onClose }: Props) {
  const [name, setName] = useState(workplace?.name ?? '')
  const [error, setError] = useState<string | null>(null)

  const activeCount = allWorkplaces.filter((w) => !w.archived).length
  // Každý den potřebuje pracoviště, poslední aktivní proto nejde archivovat.
  const isLastActive = !!workplace && !workplace.archived && activeCount <= 1

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Zadej název pracoviště.')
      return
    }
    const duplicate = allWorkplaces.some(
      (w) => w.id !== workplace?.id && w.name.toLocaleLowerCase('cs') === trimmed.toLocaleLowerCase('cs'),
    )
    if (duplicate) {
      setError('Pracoviště s tímto názvem už existuje.')
      return
    }
    if (workplace) await renameWorkplace(workplace.id, trimmed)
    else await addWorkplace(trimmed)
    onClose()
  }

  async function handleArchive() {
    if (!workplace) return
    if (isLastActive) {
      setError('Aspoň jedno pracoviště musí zůstat aktivní.')
      return
    }
    await setWorkplaceArchived(workplace.id, !workplace.archived)
    onClose()
  }

  return (
    <BottomSheet title={workplace ? 'Upravit pracoviště' : 'Nové pracoviště'} onClose={onClose}>
      <form className="field" onSubmit={handleSubmit} style={{ gap: 18 }}>
        <label className="field">
          <span className="label">Název</span>
          <input
            className="input"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
            placeholder="Např. Kancelář"
            autoFocus={!workplace}
            enterKeyHint="done"
          />
        </label>

        {error && <span className="error-text">{error}</span>}

        <button type="submit" className="primary-button">
          {workplace ? 'Uložit' : 'Přidat pracoviště'}
        </button>
      </form>

      {workplace && (
        <div className="sheet-actions">
          <button className="link-button" onClick={handleArchive}>
            {workplace.archived ? 'Obnovit' : 'Archivovat'}
          </button>
        </div>
      )}
    </BottomSheet>
  )
}
