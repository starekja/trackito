import { addDays } from 'date-fns'
import { dayTotals } from './daySummary'
import { fromISODate, monthRange, quarterOf, toISODate } from './dates'
import { formatHours } from './format'
import { fundHours } from './fund'
import type { DayRecord } from './monthSummary'
import type { ISODate } from './types'

/** Klíč měsíce 'YYYY-MM'. */
export type MonthKey = string

export function monthKey(year: number, month: number): MonthKey {
  return `${year}-${String(month).padStart(2, '0')}`
}

export interface MonthOvertime {
  quarter: number
  /** Měsíc je první ve čtvrtletí: převod je vždy 0 a nejde upravit. */
  isFirstInQuarter: boolean
  /** V posledním měsíci čtvrtletí se nevybrané saldo proplatí a vynuluje. */
  isLastInQuarter: boolean
  /** Poslední den čtvrtletí (proplacení, vynulování). */
  quarterEnd: ISODate
  /** Převod z předchozího měsíce (případně přepsaný). */
  carry: number
  /** Vypočtený převod, než ho přepíšu. */
  carryComputed: number
  carryOverridden: boolean
  /** Saldo samotného měsíce (běžící měsíc jen do dneška). */
  month: number
  /** Měsíc ještě běží (saldo je jen do dneška). */
  running: boolean
  /** Převod + měsíc. */
  total: number
}

/**
 * Saldo jednoho měsíce = (práce + nepřítomnosti − náhradní volno) − fond.
 * - Ukončený měsíc: celý fond.
 * - Běžící měsíc: fond pracovních dnů do včerejška, dnešek až když je uložený.
 * - Budoucí měsíc: 0. Dny po dnešku (např. dovolená dopředu) se zatím nepočítají.
 */
export function monthBalance(
  records: DayRecord[],
  year: number,
  month: number,
  today: ISODate,
  dailyNetHours = 8,
): { balance: number; running: boolean } {
  const { from, to } = monthRange(year, month)
  if (from > today) return { balance: 0, running: false }
  const running = to >= today
  let fundTo = to
  if (running) {
    const todaySaved = records.some((r) => r.date === today)
    fundTo = todaySaved ? today : toISODate(addDays(fromISODate(today), -1))
  }
  const creditedTo = running ? today : to
  const credited = records
    .filter((r) => r.date >= from && r.date <= creditedTo)
    .reduce((s, r) => s + dayTotals(r.allocations, r.absences).credited, 0)
  const fund = fundTo >= from ? fundHours(from, fundTo, dailyNetHours) : 0
  return { balance: credited - fund, running }
}

/**
 * Přesčasy zobrazeného měsíce s převodem z předchozích měsíců čtvrtletí.
 * Čtvrtletí začíná od nuly. Převod do měsíce jde přepsat (`carryOverrides`, klíč = měsíc,
 * DO kterého se převádí); další měsíce pak navazují na přepsanou hodnotu.
 */
export function monthOvertime(
  records: DayRecord[],
  year: number,
  month: number,
  today: ISODate,
  dailyNetHours = 8,
  carryOverrides: ReadonlyMap<MonthKey, number> = new Map(),
): MonthOvertime {
  const quarter = quarterOf(monthKey(year, month) + '-01')
  const firstMonth = (quarter - 1) * 3 + 1
  const lastMonth = firstMonth + 2

  let carry = 0
  let carryComputed = 0
  let carryOverridden = false
  let current = { balance: 0, running: false }
  for (let m = firstMonth; m <= month; m++) {
    if (m > firstMonth) {
      carryComputed = carry + current.balance
      const override = carryOverrides.get(monthKey(year, m))
      carryOverridden = override !== undefined
      carry = override ?? carryComputed
    }
    current = monthBalance(records, year, m, today, dailyNetHours)
  }

  return {
    quarter,
    isFirstInQuarter: month === firstMonth,
    isLastInQuarter: month === lastMonth,
    quarterEnd: monthRange(year, lastMonth).to,
    carry,
    carryComputed,
    carryOverridden,
    month: current.balance,
    running: current.running,
    total: carry + current.balance,
  }
}

/** Počet uložených dnů s prací po pracovištích v rozsahu (včetně krajů). */
export function workplaceDays(records: DayRecord[], from: ISODate, to: ISODate): Map<string, number> {
  const result = new Map<string, number>()
  for (const r of records) {
    if (r.date < from || r.date > to || !r.workplaceId) continue
    if (dayTotals(r.allocations, r.absences).work <= 0) continue
    result.set(r.workplaceId, (result.get(r.workplaceId) ?? 0) + 1)
  }
  return result
}

/** „+1,5“, „-2“, „0“: saldo se znaménkem. */
export function formatSigned(hours: number): string {
  return (hours > 0 ? '+' : '') + formatHours(hours)
}

/** Zadání převodu: „1,5“, „+1.5“, „-2“ i „−2“ (po 0,25 h, ±500 h). */
export function parseSignedHours(text: string): { value: number } | { error: string } {
  const normalized = text.trim().replace(/\s/g, '').replace('−', '-').replace(',', '.')
  const value = Number(normalized)
  if (!normalized || !Number.isFinite(value)) return { error: 'Zadej počet hodin, např. 1,5 nebo -2.' }
  if (Math.abs(value) > 500) return { error: 'Mimo rozsah (-500 h až +500 h).' }
  if (!Number.isInteger(value * 4)) return { error: 'Hodiny zadávej po 0,25 h.' }
  return { value: value === 0 ? 0 : value }
}
