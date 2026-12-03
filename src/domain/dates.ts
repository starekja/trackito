import { addDays, format, parseISO } from 'date-fns'
import type { ISODate } from './types'

export function toISODate(date: Date): ISODate {
  return format(date, 'yyyy-MM-dd')
}

export function fromISODate(date: ISODate): Date {
  return parseISO(date)
}

/** Všechny dny od `from` do `to` včetně. */
export function eachISODate(from: ISODate, to: ISODate): ISODate[] {
  const result: ISODate[] = []
  for (let d = fromISODate(from); toISODate(d) <= to; d = addDays(d, 1)) {
    result.push(toISODate(d))
  }
  return result
}

/** Kalendářní čtvrtletí, do kterého datum patří (1–4). */
export function quarterOf(date: ISODate): number {
  return Math.floor((Number(date.slice(5, 7)) - 1) / 3) + 1
}

/** První a poslední den čtvrtletí, do kterého datum patří. */
export function quarterRange(date: ISODate): { from: ISODate; to: ISODate } {
  const year = date.slice(0, 4)
  const q = quarterOf(date)
  const firstMonth = (q - 1) * 3 + 1
  const lastMonth = firstMonth + 2
  const lastDay = new Date(Number(year), lastMonth, 0).getDate()
  return {
    from: `${year}-${pad(firstMonth)}-01`,
    to: `${year}-${pad(lastMonth)}-${pad(lastDay)}`,
  }
}

/** První a poslední den měsíce (month 1–12). */
export function monthRange(year: number, month: number): { from: ISODate; to: ISODate } {
  const lastDay = new Date(year, month, 0).getDate()
  return { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${pad(lastDay)}` }
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}
