import { useRef, useState, type ChangeEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, ChevronUp, Download, Plus, Upload } from 'lucide-react'
import { useGoBack } from '../lib/useGoBack'
import { listProjects, listWorkplaces, moveProject } from '../db/catalog'
import type { Project, Workplace } from '../db/db'
import { backupFileName, backupToJson, createBackup, parseBackup, restoreBackup } from '../db/backup'
import { getSettings } from '../db/days'
import { toISODate } from '../domain/dates'
import { DEFAULT_SETTINGS } from '../domain/types'
import { formatWorkTime, WORK_TIME_FIELDS, type WorkTimeFieldDef } from '../domain/workTime'
import { useToast } from '../components/Toast'
import { shareOrDownload } from '../lib/shareFile'
import { WorkTimeSheet } from './nastav/WorkTimeSheet'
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
  const settings = useLiveQuery(() => getSettings(), []) ?? DEFAULT_SETTINGS
  const [workTimeEdit, setWorkTimeEdit] = useState<WorkTimeFieldDef | null>(null)
  const showToast = useToast()
  const fileInput = useRef<HTMLInputElement>(null)
  const [backupError, setBackupError] = useState<string | null>(null)

  async function handleExport() {
    setBackupError(null)
    const json = backupToJson(await createBackup())
    const file = new File([json], backupFileName(toISODate(new Date())), { type: 'application/json' })
    const result = await shareOrDownload(file, 'Trackito – záloha')
    if (result === 'downloaded') showToast('Záloha stažena')
  }

  async function handleImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBackupError(null)
    try {
      const backup = parseBackup(await file.text())
      const when = backup.exportedAt ? new Date(backup.exportedAt).toLocaleString('cs-CZ') : 'neznámého data'
      if (!window.confirm(`Obnovit zálohu z ${when}?\n\nPřepíše všechna data v aplikaci.`)) return
      await restoreBackup(backup)
      showToast('Záloha obnovena')
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Zálohu se nepodařilo obnovit.')
    }
  }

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

      {/* ---------- Pracovní doba ---------- */}
      <section className="settings-section">
        <h2 className="section-title">Pracovní doba</h2>
        <div className="list">
          {WORK_TIME_FIELDS.map((def) => (
            <div className="list-row" key={def.field}>
              <button className="list-row__main" onClick={() => setWorkTimeEdit(def)}>
                <span className="list-row__name">{def.label}</span>
                <span className="list-row__value">{formatWorkTime(def, settings[def.field])}</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Záloha dat ---------- */}
      <section className="settings-section">
        <h2 className="section-title">Záloha dat</h2>
        <span className="label">
          Data jsou jen v tomto telefonu. Zálohu si ulož do Souborů nebo pošli e-mailem.
        </span>
        <div className="settings-backup">
          <button className="pill" onClick={handleExport}>
            <Upload size={18} strokeWidth={1.5} aria-hidden />
            Exportovat zálohu
          </button>
          <button className="pill" onClick={() => fileInput.current?.click()}>
            <Download size={18} strokeWidth={1.5} aria-hidden />
            Obnovit ze zálohy
          </button>
          <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={handleImport} />
        </div>
        {backupError && <span className="error-text">{backupError}</span>}
      </section>

      {workTimeEdit && (
        <WorkTimeSheet
          def={workTimeEdit}
          value={settings[workTimeEdit.field]}
          onClose={() => setWorkTimeEdit(null)}
        />
      )}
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
