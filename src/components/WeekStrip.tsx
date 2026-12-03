import { ChevronLeft, ChevronRight } from 'lucide-react'
import { fromISODate } from '../domain/dates'
import { formatHours } from '../domain/format'
import { isWorkday } from '../domain/holidays'
import { dayAbbr } from '../domain/missing'
import type { ISODate } from '../domain/types'
import './WeekStrip.css'

interface Props {
  week: ISODate[]
  selected: ISODate
  today: ISODate
  /** Hodiny uložených dnů (práce + nepřítomnosti). */
  savedHours: Map<ISODate, number>
  isMissing: (date: ISODate) => boolean
  onSelect: (date: ISODate) => void
  onPrevWeek: () => void
  onNextWeek: () => void
}

/** Týdenní pás Po–Ne se šipkami na předchozí a další týden (mockup 05). */
export function WeekStrip({
  week,
  selected,
  today,
  savedHours,
  isMissing,
  onSelect,
  onPrevWeek,
  onNextWeek,
}: Props) {
  return (
    <div className="week">
      <button className="week__arrow week__arrow--prev" aria-label="Předchozí týden" onClick={onPrevWeek}>
        <ChevronLeft size={20} strokeWidth={1.5} />
      </button>
      {week.map((date) => {
        const missing = isMissing(date)
        const hours = savedHours.get(date)
        const status = missing
          ? 'chybí'
          : date === today
            ? 'dnes'
            : hours !== undefined
              ? `${formatHours(hours)} h`
              : ''
        const dimmed = !isWorkday(date) || date > today
        const classes = [
          'week__day',
          date === selected && 'week__day--selected',
          dimmed && 'week__day--dimmed',
          missing && 'week__day--missing',
        ]
          .filter(Boolean)
          .join(' ')
        return (
          <button
            key={date}
            className={classes}
            aria-pressed={date === selected}
            aria-label={`${dayAbbr(date)} ${fromISODate(date).getDate()}.${status ? ', ' + status : ''}`}
            onClick={() => onSelect(date)}
          >
            <span className="week__abbr">{dayAbbr(date)}</span>
            <span className="week__num">{fromISODate(date).getDate()}</span>
            <span className="week__status">{status}</span>
          </button>
        )
      })}
      <button className="week__arrow week__arrow--next" aria-label="Další týden" onClick={onNextWeek}>
        <ChevronRight size={20} strokeWidth={1.5} />
      </button>
    </div>
  )
}
