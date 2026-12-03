import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { format, getISODay } from 'date-fns'
import { cs } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, Share } from 'lucide-react'
import { listProjects, listWorkplaces } from '../db/catalog'
import { getDaysInRange, getSettings, type StoredDay } from '../db/days'
import { eachISODate, fromISODate, monthRange, quarterRange } from '../domain/dates'
import { formatHours } from '../domain/format'
import { holidayName, isWorkday } from '../domain/holidays'
import {
  ABSENCE_SHORT,
  absenceSummaryText,
  quarterBalance,
  summarizeMonth,
  type CalendarDay,
  type DayRecord,
} from '../domain/monthSummary'
import { DEFAULT_SETTINGS, type ISODate } from '../domain/types'
import { useToday } from '../lib/useToday'
import { ExportSheet } from './analyzuj/ExportSheet'
import './Analyzuj.css'

const ABSENCE_DOT = 'var(--ink-disabled)'

function toRecord(d: StoredDay): DayRecord {
  return { date: d.day.date, workplaceId: d.day.workplaceId, allocations: d.allocations, absences: d.absences }
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Analyzuj – měsíční přehled (mockup 07). */
export function Analyzuj() {
  const today = useToday()
  const navigate = useNavigate()
  const [exportOpen, setExportOpen] = useState(false)
  // Zobrazený měsíc je v adrese (?m=2026-11), aby zůstal po návratu z Doplnit den.
  const [params, setParams] = useSearchParams()
  const m = /^(\d{4})-(\d{2})$/.exec(params.get('m') ?? '')
  const month = m
    ? { year: Number(m[1]), month: Number(m[2]) }
    : { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) }
  const setMonth = (next: { year: number; month: number }) =>
    setParams({ m: `${next.year}-${String(next.month).padStart(2, '0')}` }, { replace: true })

  const range = monthRange(month.year, month.month)
  const quarter = quarterRange(today)
  // Načíst zobrazený měsíc i celé aktuální čtvrtletí (karta přesčasů).
  const loadFrom = range.from < quarter.from ? range.from : quarter.from
  const loadTo = range.to > quarter.to ? range.to : quarter.to

  const stored = useLiveQuery(() => getDaysInRange(loadFrom, loadTo), [loadFrom, loadTo])
  const projects = useLiveQuery(() => listProjects(), [])
  const workplaces = useLiveQuery(() => listWorkplaces(), [])
  const settings = useLiveQuery(() => getSettings(), []) ?? DEFAULT_SETTINGS

  if (!stored || !projects || !workplaces) return <main className="screen" />

  const records = stored.map(toRecord)
  const summary = summarizeMonth(records, range, settings.dailyNetHours)
  const overtime = quarterBalance(records, today, settings.dailyNetHours)
  const projectById = new Map(projects.map((p) => [p.id, p]))
  const workplaceName = (id: string) => workplaces.find((w) => w.id === id)?.name ?? id

  const shiftMonth = (delta: number) => {
    const index = month.year * 12 + (month.month - 1) + delta
    setMonth({ year: Math.floor(index / 12), month: (index % 12) + 1 })
  }

  const monthDate = fromISODate(range.from)
  const dates = eachISODate(range.from, range.to)
  const leadingBlanks = getISODay(monthDate) - 1
  const progress = summary.fund > 0 ? Math.min(1, summary.total / summary.fund) : 0
  const quarterEnd = fromISODate(overtime.to)

  return (
    <main className="screen analyze">
      <header className="analyze__month">
        <button className="icon-button" aria-label="Předchozí měsíc" onClick={() => shiftMonth(-1)}>
          <ChevronLeft size={22} strokeWidth={1.5} />
        </button>
        <div className="analyze__month-title">
          <h1 className="title">{capitalize(format(monthDate, 'LLLL', { locale: cs }))}</h1>
          <span className="label">{month.year}</span>
        </div>
        <button className="icon-button" aria-label="Další měsíc" onClick={() => shiftMonth(1)}>
          <ChevronRight size={22} strokeWidth={1.5} />
        </button>
      </header>

      <section className="analyze__total">
        <div className="analyze__total-row">
          <span className="analyze__total-number">{formatHours(summary.total)} h</span>
          <span className="label">z fondu {formatHours(summary.fund)} h</span>
        </div>
        <div className="analyze__progress">
          <div style={{ width: `${progress * 100}%` }} />
        </div>
      </section>

      <section className="calendar">
        <div className="calendar__weekdays">
          {['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className="calendar__grid">
          {Array.from({ length: leadingBlanks }, (_, i) => (
            <div key={'blank' + i} className="calendar__cell calendar__cell--blank" />
          ))}
          {dates.map((date) => (
            <CalendarCell
              key={date}
              date={date}
              today={today}
              day={summary.days.get(date)}
              colorOf={(id) => projectById.get(id)?.color ?? ABSENCE_DOT}
              onOpen={() => navigate(`/doplnit?date=${date}`)}
            />
          ))}
        </div>
      </section>

      <section className="analyze__cards">
        <div className="card">
          <span className="card__label">Přesčasy Q{overtime.quarter}</span>
          <span className="card__value">
            {overtime.balance > 0 ? '+' : ''}
            {formatHours(overtime.balance)} h
          </span>
          <span className="card__note">
            {overtime.balance > 0 ? 'Nevybrané se proplatí' : 'Saldo se vynuluje'}{' '}
            {quarterEnd.getDate()}. {quarterEnd.getMonth() + 1}.
          </span>
        </div>
        <div className="card">
          <span className="card__label">Nepřítomnosti</span>
          <span className="card__value">{formatHours(summary.absences.total)} h</span>
          <span className="card__note">{absenceSummaryText(summary.absences) || 'Žádné'}</span>
        </div>
      </section>

      <section className="analyze__projects">
        <h2 className="section-title analyze__projects-title">Projekty</h2>
        {summary.byProject.length === 0 && <p className="muted analyze__empty">Tento měsíc bez hodin.</p>}
        {summary.byProject.map(({ projectId, hours }, i) => {
          const p = projectById.get(projectId)
          return (
            <div
              className={'analyze__project' + (i === summary.byProject.length - 1 ? ' analyze__project--last' : '')}
              key={projectId}
            >
              <span className="analyze__project-name">
                <span className="dot" style={{ background: p?.color ?? ABSENCE_DOT }} />
                {p?.name ?? 'Smazaný projekt'}
              </span>
              <span className="analyze__project-hours">{formatHours(hours)} h</span>
            </div>
          )
        })}
        {summary.byWorkplace.length > 0 && (
          <div className="analyze__workplaces">
            {summary.byWorkplace.map(({ workplaceId, hours }) => (
              <span className="tag" key={workplaceId}>
                {workplaceName(workplaceId)} {formatHours(hours)} h
              </span>
            ))}
          </div>
        )}
      </section>

      <button className="primary-button analyze__export" onClick={() => setExportOpen(true)}>
        <Share size={20} strokeWidth={1.5} aria-hidden />
        Exportovat a sdílet CSV
      </button>

      {exportOpen && <ExportSheet month={month} onClose={() => setExportOpen(false)} />}
    </main>
  )
}

interface CellProps {
  date: ISODate
  today: ISODate
  day: CalendarDay | undefined
  colorOf: (projectId: string) => string
  onOpen: () => void
}

/** Den v kalendáři: číslo, hodiny (nebo svátek / nepřítomnost) a tečky projektů. */
function CalendarCell({ date, today, day, colorOf, onOpen }: CellProps) {
  const holiday = holidayName(date)
  let label = ''
  if (day && !day.hasWork && day.absenceTypes.length === 1 && day.hours >= 8) {
    label = ABSENCE_SHORT[day.absenceTypes[0]]
  } else if (day) {
    label = formatHours(day.hours)
  } else if (holiday) {
    label = 'svátek'
  }
  const dots = day ? [...day.projectIds.map(colorOf), ...(day.absenceTypes.length ? [ABSENCE_DOT] : [])] : []
  const classes = [
    'calendar__cell',
    !isWorkday(date) && 'calendar__cell--off',
    date === today && 'calendar__cell--today',
    day && 'calendar__cell--filled',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button
      className={classes}
      onClick={onOpen}
      aria-label={`${fromISODate(date).getDate()}. ${label ? label : 'bez záznamu'}${holiday ? ', ' + holiday : ''}`}
    >
      <span className="calendar__num">{fromISODate(date).getDate()}</span>
      <span className="calendar__label">{label}</span>
      <span className="calendar__dots">
        {dots.slice(0, 4).map((c, i) => (
          <span key={i} className="calendar__dot" style={{ background: date === today ? 'var(--on-ink)' : c }} />
        ))}
      </span>
    </button>
  )
}
