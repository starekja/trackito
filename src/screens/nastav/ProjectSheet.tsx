import { useState, type FormEvent } from 'react'
import { BottomSheet } from '../../components/BottomSheet'
import type { Project } from '../../db/db'
import {
  addProject,
  deleteProject,
  projectHasRecords,
  setProjectArchived,
  suggestColor,
  updateProject,
} from '../../db/catalog'
import { PROJECT_COLORS } from '../../lib/colors'

interface Props {
  /** null = nový projekt */
  project: Project | null
  allProjects: Project[]
  onClose: () => void
}

export function ProjectSheet({ project, allProjects, onClose }: Props) {
  const [name, setName] = useState(project?.name ?? '')
  const [color, setColor] = useState(project?.color ?? suggestColor(allProjects))
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Zadej název projektu.')
      return
    }
    const duplicate = allProjects.some(
      (p) => p.id !== project?.id && p.name.toLocaleLowerCase('cs') === trimmed.toLocaleLowerCase('cs'),
    )
    if (duplicate) {
      setError('Projekt s tímto názvem už existuje.')
      return
    }
    if (project) await updateProject(project.id, { name: trimmed, color })
    else await addProject({ name: trimmed, color })
    onClose()
  }

  async function handleArchive() {
    if (!project) return
    await setProjectArchived(project.id, !project.archived)
    onClose()
  }

  async function handleDelete() {
    if (!project) return
    if (await projectHasRecords(project.id)) {
      setError('Projekt má záznamy, lze ho jen archivovat.')
      return
    }
    if (!window.confirm(`Smazat projekt „${project.name}“? Tohle nejde vrátit.`)) return
    await deleteProject(project.id)
    onClose()
  }

  return (
    <BottomSheet title={project ? 'Upravit projekt' : 'Nový projekt'} onClose={onClose}>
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
            placeholder="Např. Haptika"
            autoFocus={!project}
            enterKeyHint="done"
          />
        </label>

        <div className="field">
          <span className="label">Barva</span>
          <div className="color-grid" role="radiogroup" aria-label="Barva projektu">
            {PROJECT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={c === color}
                aria-label={`Barva ${c}`}
                className={'color-swatch' + (c === color ? ' color-swatch--selected' : '')}
                style={{ background: c }}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
        </div>

        {error && <span className="error-text">{error}</span>}

        <button type="submit" className="primary-button">
          {project ? 'Uložit' : 'Přidat projekt'}
        </button>
      </form>

      {project && (
        <div className="sheet-actions">
          <button className="link-button" onClick={handleArchive}>
            {project.archived ? 'Obnovit' : 'Archivovat'}
          </button>
          <button className="link-button link-button--danger" onClick={handleDelete}>
            Smazat
          </button>
        </div>
      )}
    </BottomSheet>
  )
}
