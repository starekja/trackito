import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, ChevronUp, Plus } from 'lucide-react'
import { useGoBack } from '../lib/useGoBack'
import { listProjects, listWorkplaces, moveProject } from '../db/catalog'
import type { Project, Workplace } from '../db/db'
import { ProjectSheet } from './nastav/ProjectSheet'
import { WorkplaceSheet } from './nastav/WorkplaceSheet'
import './Nastav.css'

type ProjectEdit = { mode: 'new' } | { mode: 'edit'; project: Project }
type WorkplaceEdit = { mode: 'new' } | { mode: 'edit'; workplace: Workplace }

export function Nastav() {
  const goBack = useGoBack()
  const projects = useLiveQuery(() => listProjects(), [])
  const workplaces = useLiveQuery(() => listWorkplaces(), [])
  const [projectEdit, setProjectEdit] = useState<ProjectEdit | null>(null)
  const [workplaceEdit, setWorkplaceEdit] = useState<WorkplaceEdit | null>(null)

  const activeProjects = projects?.filter((p) => !p.archived) ?? []
  const archivedProjects = projects?.filter((p) => p.archived) ?? []
  const activeWorkplaces = workplaces?.filter((w) => !w.archived) ?? []
  const archivedWorkplaces = workplaces?.filter((w) => w.archived) ?? []

  return (
    <main className="screen">
      <header className="form-header">
        <button className="text-button form-header__back" onClick={goBack}>
          Zpět
        </button>
        <h1 className="form-header__title">Nastav</h1>
      </header>

      {/* ---------- Projekty ---------- */}
      <section className="settings-section">
        <h2 className="section-title">Projekty</h2>
        <span className="label">Pořadí odpovídá seznamu táhel na obrazovce Pracuj.</span>

        {projects && activeProjects.length === 0 && (
          <p className="muted settings-empty">Zatím žádný projekt.</p>
        )}

        <div className="list">
          {activeProjects.map((p, i) => (
            <div className="list-row" key={p.id}>
              <button
                className="list-row__main"
                onClick={() => setProjectEdit({ mode: 'edit', project: p })}
              >
                <span className="dot" style={{ background: p.color }} />
                <span className="list-row__name">{p.name}</span>
              </button>
              <button
                className="icon-button"
                aria-label={`Posunout ${p.name} výš`}
                disabled={i === 0}
                onClick={() => moveProject(p.id, -1)}
              >
                <ChevronUp size={20} strokeWidth={1.5} />
              </button>
              <button
                className="icon-button"
                aria-label={`Posunout ${p.name} níž`}
                disabled={i === activeProjects.length - 1}
                onClick={() => moveProject(p.id, 1)}
              >
                <ChevronDown size={20} strokeWidth={1.5} />
              </button>
            </div>
          ))}
        </div>

        <button className="pill settings-add" onClick={() => setProjectEdit({ mode: 'new' })}>
          <Plus size={18} strokeWidth={1.5} aria-hidden />
          Přidat projekt
        </button>

        {archivedProjects.length > 0 && (
          <>
            <span className="label settings-archived-title">Archivované</span>
            <div className="list">
              {archivedProjects.map((p) => (
                <div className="list-row" key={p.id}>
                  <button
                    className="list-row__main muted"
                    onClick={() => setProjectEdit({ mode: 'edit', project: p })}
                  >
                    <span className="dot" style={{ background: p.color }} />
                    <span className="list-row__name">{p.name}</span>
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* ---------- Pracoviště ---------- */}
      <section className="settings-section">
        <h2 className="section-title">Pracoviště</h2>

        <div className="list">
          {activeWorkplaces.map((w) => (
            <div className="list-row" key={w.id}>
              <button
                className="list-row__main"
                onClick={() => setWorkplaceEdit({ mode: 'edit', workplace: w })}
              >
                <span className="list-row__name">{w.name}</span>
              </button>
            </div>
          ))}
        </div>

        <button className="pill settings-add" onClick={() => setWorkplaceEdit({ mode: 'new' })}>
          <Plus size={18} strokeWidth={1.5} aria-hidden />
          Přidat pracoviště
        </button>

        {archivedWorkplaces.length > 0 && (
          <>
            <span className="label settings-archived-title">Archivovaná</span>
            <div className="list">
              {archivedWorkplaces.map((w) => (
                <div className="list-row" key={w.id}>
                  <button
                    className="list-row__main muted"
                    onClick={() => setWorkplaceEdit({ mode: 'edit', workplace: w })}
                  >
                    <span className="list-row__name">{w.name}</span>
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {projectEdit && projects && (
        <ProjectSheet
          project={projectEdit.mode === 'edit' ? projectEdit.project : null}
          allProjects={projects}
          onClose={() => setProjectEdit(null)}
        />
      )}
      {workplaceEdit && workplaces && (
        <WorkplaceSheet
          workplace={workplaceEdit.mode === 'edit' ? workplaceEdit.workplace : null}
          allWorkplaces={workplaces}
          onClose={() => setWorkplaceEdit(null)}
        />
      )}
    </main>
  )
}
