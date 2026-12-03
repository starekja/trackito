import { eachISODate, monthRange, quarterRange } from './dates'
import { isWorkday } from './holidays'
import type { ISODate } from './types'

/** Počet pracovních dnů (Po–Pá bez svátků) v rozsahu včetně krajů. */
export function countWorkdays(from: ISODate, to: ISODate): number {
  return eachISODate(from, to).filter(isWorkday).length
}

/** Fond hodin v rozsahu = pracovní dny × denní úvazek. */
export function fundHours(from: ISODate, to: ISODate, dailyNetHours = 8): number {
  return countWorkdays(from, to) * dailyNetHours
}

/** Měsíční fond (month 1–12). */
export function monthFund(year: number, month: number, dailyNetHours = 8): number {
  const { from, to } = monthRange(year, month)
  return fundHours(from, to, dailyNetHours)
}

/** Fond celého čtvrtletí, do kterého datum patří. */
export function quarterFund(date: ISODate, dailyNetHours = 8): number {
  const { from, to } = quarterRange(date)
  return fundHours(from, to, dailyNetHours)
}

/** Denní fond: úvazek v pracovní den, jinak 0. */
export function dayFund(date: ISODate, dailyNetHours = 8): number {
  return isWorkday(date) ? dailyNetHours : 0
}
