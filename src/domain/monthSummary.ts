import { dayTotals } from './daySummary'
import { quarterOf, quarterRange } from './dates'
import { formatHours } from './format'
import { fundHours } from './fund'
import { ABSENCE_LABELS, ABSENCE_TYPES, FULL_DAY_ABSENCE_HOURS, type AbsenceType, type ISODate } from './types'

/** Uložený den, jak ho potřebují souhrny. */
export interface DayRecord {
  date: ISODate
  workplaceId: string
  allocations: { projectId: string; hours: number; seq: number }[]
  absences: { type: AbsenceType; hours: number }[]
}

export interface CalendarDay {
  /** Práce + všechny nepřítomnosti. */
  hours: number
  /** Projekty s hodinami v pořadí na ose. */
  projectIds: string[]
  absenceTypes: AbsenceType[]
  hasWork: boolean
}

export interface MonthSummary {
  /** Práce + nepřítomnosti za měsíc. */
  total: number
  fund: number
  days: Map<ISODate, CalendarDay>
  /** Hodiny po projektech, sestupně. */
  byProject: { projectId: string; hours: number }[]
  /** Hodiny práce po pracovištích, sestupně. */
  byWorkplace: { workplaceId: string; hours: number }[]
  absences: AbsenceSummary
}

export interface AbsenceSummary {
  total: number
  byType: { type: AbsenceType; hours: number }[]
}

export function summarizeMonth(
  records: DayRecord[],
  range: { from: ISODate; to: ISODate },
  dailyNetHours = 8,
): MonthSummary {
  const inMonth = records.filter((r) => r.date >= range.from && r.date <= range.to)
  const days = new Map<ISODate, CalendarDay>()
  const projects = new Map<string, number>()
  const workplaces = new Map<string, number>()
  const absenceHours = new Map<AbsenceType, number>()
  let total = 0

  for (const r of inMonth) {
    const totals = dayTotals(r.allocations, r.absences)
    total += totals.covered
    const working = r.allocations.filter((a) => a.hours > 0).sort((a, b) => a.seq - b.seq)
    days.set(r.date, {
      hours: totals.covered,
      projectIds: [...new Set(working.map((a) => a.projectId))],
      absenceTypes: ABSENCE_TYPES.filter((t) => r.absences.some((a) => a.type === t && a.hours > 0)),
      hasWork: totals.work > 0,
    })
    for (const a of working) projects.set(a.projectId, (projects.get(a.projectId) ?? 0) + a.hours)
    if (totals.work > 0) workplaces.set(r.workplaceId, (workplaces.get(r.workplaceId) ?? 0) + totals.work)
    for (const a of r.absences) absenceHours.set(a.type, (absenceHours.get(a.type) ?? 0) + a.hours)
  }

  const sortDesc = <T extends { hours: number }>(list: T[]) => list.sort((a, b) => b.hours - a.hours)

  return {
    total,
    fund: fundHours(range.from, range.to, dailyNetHours),
    days,
    byProject: sortDesc([...projects].map(([projectId, hours]) => ({ projectId, hours }))),
    byWorkplace: sortDesc([...workplaces].map(([workplaceId, hours]) => ({ workplaceId, hours }))),
    absences: {
      total: [...absenceHours.values()].reduce((s, h) => s + h, 0),
      byType: ABSENCE_TYPES.filter((t) => absenceHours.has(t)).map((type) => ({
        type,
        hours: absenceHours.get(type)!,
      })),
    },
  }
}

/** „1 den“, „2 dny“, „5 dní“. */
export function pluralDays(n: number): string {
  if (n === 1) return '1 den'
  if (n >= 2 && n <= 4) return `${n} dny`
  return `${n} dní`
}

/** Popisek karty nepřítomností, např. „Dovolená 1 den, Lékař 2 h“. */
export function absenceSummaryText(summary: AbsenceSummary): string {
  return summary.byType
    .map(({ type, hours }) => {
      const amount =
        hours % FULL_DAY_ABSENCE_HOURS === 0
          ? pluralDays(hours / FULL_DAY_ABSENCE_HOURS)
          : `${formatHours(hours)} h`
      return `${ABSENCE_LABELS[type]} ${amount}`
    })
    .join(', ')
}

/** Zkratka celodenní nepřítomnosti v kalendáři. */
export const ABSENCE_SHORT: Record<AbsenceType, string> = {
  vacation: 'dov.',
  doctor: 'lékař',
  sick: 'nemoc',
  comp_leave: 'NV',
}

export interface QuarterBalance {
  quarter: number
  from: ISODate
  to: ISODate
  /** Práce + dovolená, lékař, nemoc (bez náhradního volna). */
  credited: number
  fund: number
  /** Saldo přesčasů = započtené hodiny − fond celého čtvrtletí. */
  balance: number
}

/**
 * Přesčasy za čtvrtletí, do kterého patří `date`.
 * Saldo = (práce + nepřítomnosti) − fond celého čtvrtletí; náhradní volno ho snižuje.
 * Na konci čtvrtletí se saldo nuluje (každé čtvrtletí se počítá samostatně).
 */
export function quarterBalance(
  records: DayRecord[],
  date: ISODate,
  dailyNetHours = 8,
): QuarterBalance {
  const { from, to } = quarterRange(date)
  const credited = records
    .filter((r) => r.date >= from && r.date <= to)
    .reduce((s, r) => s + dayTotals(r.allocations, r.absences).credited, 0)
  const fund = fundHours(from, to, dailyNetHours)
  return { quarter: quarterOf(date), from, to, credited, fund, balance: credited - fund }
}
