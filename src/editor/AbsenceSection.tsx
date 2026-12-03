import { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { HoursSlider } from '../components/HoursSlider'
import { MAX_ABSENCE_HOURS } from '../domain/daySummary'
import { absenceHoursOf } from '../domain/dayEditorState'
import { formatHours } from '../domain/format'
import { ABSENCE_LABELS, ABSENCE_TYPES, FULL_DAY_ABSENCE_HOURS, type AbsenceType, type DayInput } from '../domain/types'

const ABSENCE_COLOR = 'var(--ink-disabled)'

interface Props {
  state: DayInput
  onChange: (type: AbsenceType, hours: number) => void
  onFullDayVacation: () => void
}

/**
 * Sekce Nepřítomnost pod projekty (návrh design/proposals/08).
 * Sbalená; den, který už nepřítomnost má, se otevře rozbalený.
 * Táhla 0–8 h, nepotřebují začátek práce.
 */
export function AbsenceSection({ state, onChange, onFullDayVacation }: Props) {
  const total = state.absences.reduce((s, a) => s + a.hours, 0)
  const [open, setOpen] = useState(total > 0)
  const isFullVacation = absenceHoursOf(state, 'vacation') >= FULL_DAY_ABSENCE_HOURS

  return (
    <section className={'absences' + (open ? ' absences--open' : '')}>
      <button className="absences__toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>Nepřítomnost</span>
        <span className="absences__summary">
          {total > 0 && `${formatHours(total)} h`}
          {open ? (
            <ChevronUp size={20} strokeWidth={1.5} aria-hidden />
          ) : (
            <ChevronDown size={20} strokeWidth={1.5} aria-hidden />
          )}
        </span>
      </button>

      {open && (
        <>
          <div className="absences__list">
            {ABSENCE_TYPES.map((type) => {
              const hours = absenceHoursOf(state, type)
              const active = hours > 0
              return (
                <div className="project-row" key={type}>
                  <div className="project-row__head">
                    <span className={'project-row__name' + (active ? '' : ' muted')}>
                      <span className="dot" style={{ background: ABSENCE_COLOR }} />
                      <span className="project-row__title">{ABSENCE_LABELS[type]}</span>
                    </span>
                    <span className={'project-row__hours' + (active ? '' : ' project-row__hours--zero')}>
                      {formatHours(hours)} h
                    </span>
                  </div>
                  <HoursSlider
                    value={hours}
                    max={MAX_ABSENCE_HOURS}
                    color={ABSENCE_COLOR}
                    label={`${ABSENCE_LABELS[type]} – hodiny`}
                    onChange={(h) => onChange(type, h)}
                  />
                </div>
              )
            })}
          </div>
          <button
            className={'pill absences__full-day' + (isFullVacation ? ' pill--selected' : '')}
            aria-pressed={isFullVacation}
            onClick={onFullDayVacation}
          >
            Celý den dovolená
          </button>
        </>
      )}
    </section>
  )
}
