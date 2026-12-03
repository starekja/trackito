import { useEffect, useMemo, useState, type RefObject } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Clock, FileText, PenLine } from 'lucide-react'
import { listProjects, listWorkplaces } from '../db/catalog'
import { getSettings } from '../db/days'
import { HoursSlider } from '../components/HoursSlider'
import { TimelineBar } from '../components/TimelineBar'
import { useToast } from '../components/Toast'
import { buildTimeline } from '../domain/timeline'
import { dayBalance, dayTotals, type DayBalance } from '../domain/daySummary'
import { formatHours, formatTime } from '../domain/format'
import { activeAbsenceTypes, hoursOf, noteOf } from '../domain/dayEditorState'
import { AbsenceSection } from './AbsenceSection'
import { NoteSheet } from './NoteSheet'
import { ABSENCE_LABELS, DEFAULT_SETTINGS, type ISODate } from '../domain/types'
import { StartSheet } from './StartSheet'
import { useDayEditor } from './useDayEditor'
import './DayEditor.css'

interface Props {
  date: ISODate
  /** Text hlavního tlačítka, např. „Uložit den“ nebo „Uložit středu 2. 12.“. */
  saveLabel: string
  /** Zavolá se po uložení dne (místo výchozího toastu „Den uložen“). */
  onSaved?: () => void
  /** Ovládání zvenku (Zrušit v Doplnit den zahodí čekající změnu). */
  controlRef?: RefObject<DayEditorControl | null>
}

export interface DayEditorControl {
  discardPending: () => void
}

function balanceText(b: DayBalance): string | null {
  switch (b.kind) {
    case 'remaining':
      return `zbývá ${formatHours(b.hours)} h`
    case 'overtime':
      return `+${formatHours(b.hours)} h přesčas`
    case 'done':
      return 'fond splněn'
    default:
      return null
  }
}

/**
 * Editor jednoho dne: velké číslo, časová osa, začátek práce, pracoviště a táhla projektů.
 * Sdílí ho obrazovky Pracuj a Doplnit den.
 */
export function DayEditor({ date, saveLabel, onSaved, controlRef }: Props) {
  const editor = useDayEditor(date)
  const { state, discardPending } = editor
  useEffect(() => {
    if (!controlRef) return
    controlRef.current = { discardPending }
    return () => {
      controlRef.current = null
    }
  }, [controlRef, discardPending])
  const showToast = useToast()
  const projects = useLiveQuery(() => listProjects(), [])
  const workplaces = useLiveQuery(() => listWorkplaces(), [])
  const settings = useLiveQuery(() => getSettings(), []) ?? DEFAULT_SETTINGS
  const [startOpen, setStartOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  /** Projekt, jehož poznámka je otevřená. */
  const [noteFor, setNoteFor] = useState<string | null>(null)

  const colorOf = useMemo(() => {
    const map = new Map(projects?.map((p) => [p.id, p.color]))
    return (id: string) => map.get(id) ?? 'var(--ink-disabled)'
  }, [projects])

  if (!state || !projects || !workplaces) return null

  const timeline = buildTimeline(state.start, state.allocations, settings)
  const totals = dayTotals(state.allocations, state.absences)
  const balance = dayBalance(date, totals.covered, settings.dailyNetHours)

  const summary =
    totals.covered === 0
      ? 'Potáhni projekty a nastav jim hodiny'
      : [
          timeline && timeline.workMinutes > 0
            ? `${formatTime(timeline.start)}–${formatTime(timeline.end)}${timeline.hasLunch ? ' (vč. oběda)' : ''}`
            : null,
          activeAbsenceTypes(state)
            .map((t) => ABSENCE_LABELS[t])
            .join(', ') || null,
          balanceText(balance),
        ]
          .filter(Boolean)
          .join(' · ')

  // Aktivní projekty + archivované, které mají v tento den hodiny nebo poznámku.
  const visibleProjects = projects.filter(
    (p) => !p.archived || state.allocations.some((a) => a.projectId === p.id),
  )
  const noteProject = noteFor ? (projects.find((p) => p.id === noteFor) ?? null) : null
  const visibleWorkplaces = workplaces.filter((w) => !w.archived || w.id === state.workplaceId)

  async function handleSave() {
    if (totals.covered === 0) {
      showToast('Nejdřív potáhni projekty')
      return
    }
    setSaving(true)
    try {
      await editor.save()
      if (onSaved) onSaved()
      else showToast('Den uložen')
    } finally {
      setSaving(false)
    }
  }

  function handleFullDayVacation() {
    if (totals.work > 0 && !window.confirm('Vynulovat projekty a nastavit 8 h dovolené?')) return
    editor.fullDayVacation()
  }

  async function handleReset() {
    if (
      editor.mode === 'saved' &&
      !window.confirm('Den je uložený. Vynulováním smažeš jeho hodiny, začátek i poznámky.')
    ) {
      return
    }
    await editor.reset()
  }

  return (
    <>
      <div className="day-total">
        <span className="day-total__number">
          {formatHours(totals.covered)}
          <span className="day-total__unit"> h</span>
        </span>
        <span className="day-total__summary">{summary}</span>
      </div>

      <TimelineBar timeline={timeline} colorOf={colorOf} />

      <div className="pill-row">
        <button
          className={'pill pill--start' + (state.start === null ? ' pill--start-empty' : '')}
          onClick={() => setStartOpen(true)}
        >
          <Clock size={state.start === null ? 12 : 18} strokeWidth={1.5} aria-hidden />
          <span>{state.start === null ? 'Začátek?' : `od ${formatTime(state.start)}`}</span>
        </button>
        {visibleWorkplaces.map((w) => (
          <button
            key={w.id}
            className={'pill' + (w.id === state.workplaceId ? ' pill--selected' : '')}
            aria-pressed={w.id === state.workplaceId}
            onClick={() => editor.selectWorkplace(w.id)}
          >
            {w.name}
          </button>
        ))}
      </div>

      <section className="projects">
        <div className="projects__header">
          <span className="label">Projekty · potáhni, kolik hodin</span>
          <button className="link-button projects__reset" onClick={handleReset}>
            Vynulovat
          </button>
        </div>

        {visibleProjects.length === 0 && (
          <p className="projects__empty muted">
            Zatím nemáš žádné projekty. <Link to="/nastav">Přidej je v Nastav</Link>.
          </p>
        )}

        {visibleProjects.map((p) => {
          const hours = hoursOf(state, p.id)
          const active = hours > 0
          const note = noteOf(state, p.id)
          return (
            <div className="project-row" key={p.id}>
              <div className="project-row__head">
                <span className={'project-row__name' + (active ? '' : ' muted')}>
                  <span className="dot" style={{ background: p.color }} />
                  <span className="project-row__title">{p.name}</span>
                </span>
                <span className="project-row__right">
                  <span className={'project-row__hours' + (active ? '' : ' project-row__hours--zero')}>
                    {formatHours(hours)} h
                  </span>
                  {active && (
                    <button
                      className={'note-button' + (note ? ' note-button--filled' : '')}
                      aria-label={`${note ? 'Upravit' : 'Přidat'} poznámku k projektu ${p.name}`}
                      onClick={() => setNoteFor(p.id)}
                    >
                      {note ? (
                        <FileText size={18} strokeWidth={1.5} aria-hidden />
                      ) : (
                        <PenLine size={18} strokeWidth={1.5} aria-hidden />
                      )}
                    </button>
                  )}
                </span>
              </div>
              {active && note && (
                <button className="project-row__note" onClick={() => setNoteFor(p.id)}>
                  {note.split('\n')[0]}
                </button>
              )}
              <HoursSlider
                value={hours}
                color={p.color}
                label={`${p.name} – hodiny`}
                onChange={(h) => editor.setHours(p.id, h)}
                blocked={state.start === null}
                onBlocked={() => setStartOpen(true)}
              />
            </div>
          )
        })}
      </section>

      <AbsenceSection
        state={state}
        onChange={editor.setAbsence}
        onFullDayVacation={handleFullDayVacation}
      />

      <button className="primary-button" onClick={handleSave} disabled={saving}>
        {saveLabel}
      </button>

      {noteProject && (
        <NoteSheet
          project={noteProject}
          hours={hoursOf(state, noteProject.id)}
          note={noteOf(state, noteProject.id)}
          onClose={() => setNoteFor(null)}
          onSave={(text) => {
            editor.setNote(noteProject.id, text)
            setNoteFor(null)
          }}
        />
      )}

      {startOpen && (
        <StartSheet
          initial={state.start ?? settings.lastStart}
          onClose={() => setStartOpen(false)}
          onConfirm={(start) => {
            editor.setStart(start)
            setStartOpen(false)
          }}
        />
      )}
    </>
  )
}
