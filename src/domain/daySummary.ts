import { dayFund } from './fund'
import type { AbsenceType, ISODate } from './types'

export const HOURS_STEP = 0.25
export const MAX_HOURS = 10

interface Hours {
  hours: number
}

/** Táhla nepřítomností jdou do 8 h (celý den). */
export const MAX_ABSENCE_HOURS = 8

/** Hodnota táhla zarovnaná na krok 0,25 h v rozsahu 0–max (výchozí 10 h). */
export function snapHours(hours: number, max = MAX_HOURS): number {
  const snapped = Math.round(hours / HOURS_STEP) * HOURS_STEP
  return Math.min(max, Math.max(0, snapped))
}

/** Platné hodiny uloženého záznamu: krok 0,25 h, 0 < hours ≤ 10. */
export function isValidHours(hours: number): boolean {
  return hours > 0 && hours <= MAX_HOURS && Number.isInteger(hours / HOURS_STEP)
}

export interface DayTotals {
  /** Čistá práce na projektech. */
  work: number
  /** Všechny nepřítomnosti včetně náhradního volna. */
  absence: number
  /** Kolik hodin den kryje: práce + všechny nepřítomnosti. Pro „zbývá“ a „chybí“. */
  covered: number
  /** Kolik se započítá do salda přesčasů: práce + dovolená, lékař, nemoc (bez náhradního volna). */
  credited: number
}

export function dayTotals(
  allocations: Hours[],
  absences: (Hours & { type: AbsenceType })[],
): DayTotals {
  const work = sum(allocations)
  const absence = sum(absences)
  const compLeave = sum(absences.filter((a) => a.type === 'comp_leave'))
  return { work, absence, covered: work + absence, credited: work + absence - compLeave }
}

export type DayBalance =
  | { kind: 'empty' }
  | { kind: 'remaining'; hours: number }
  | { kind: 'overtime'; hours: number }
  | { kind: 'done' }

/**
 * Stav dne vůči dennímu fondu (řádek pod velkým číslem):
 * „zbývá 0,5 h“, „+0,5 h přesčas“, nebo „fond splněn“.
 * Víkend a svátek mají fond 0, každá hodina je tedy přesčas.
 */
export function dayBalance(date: ISODate, covered: number, dailyNetHours = 8): DayBalance {
  if (covered <= 0) return { kind: 'empty' }
  const diff = covered - dayFund(date, dailyNetHours)
  if (diff < 0) return { kind: 'remaining', hours: -diff }
  if (diff > 0) return { kind: 'overtime', hours: diff }
  return { kind: 'done' }
}

function sum(items: Hours[]): number {
  return items.reduce((s, i) => s + i.hours, 0)
}
