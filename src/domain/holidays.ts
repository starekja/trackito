import { addDays, getDay } from 'date-fns'
import { fromISODate, toISODate } from './dates'
import type { ISODate } from './types'

/** Pevné české státní svátky a ostatní svátky (MM-DD). */
const FIXED_HOLIDAYS: Record<string, string> = {
  '01-01': 'Den obnovy samostatného českého státu',
  '05-01': 'Svátek práce',
  '05-08': 'Den vítězství',
  '07-05': 'Den slovanských věrozvěstů Cyrila a Metoděje',
  '07-06': 'Den upálení mistra Jana Husa',
  '09-28': 'Den české státnosti',
  '10-28': 'Den vzniku samostatného československého státu',
  '11-17': 'Den boje za svobodu a demokracii',
  '12-24': 'Štědrý den',
  '12-25': '1. svátek vánoční',
  '12-26': '2. svátek vánoční',
}

/** Velikonoční neděle podle gregoriánského kalendáře (anonymní algoritmus). */
export function easterSunday(year: number): Date {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(year, month - 1, day)
}

const cache = new Map<number, Map<ISODate, string>>()

/** Všechny české svátky v roce: datum → název. */
export function czechHolidays(year: number): Map<ISODate, string> {
  const cached = cache.get(year)
  if (cached) return cached

  const result = new Map<ISODate, string>()
  for (const [md, name] of Object.entries(FIXED_HOLIDAYS)) {
    result.set(`${year}-${md}`, name)
  }
  const easter = easterSunday(year)
  result.set(toISODate(addDays(easter, -2)), 'Velký pátek')
  result.set(toISODate(addDays(easter, 1)), 'Velikonoční pondělí')

  const sorted = new Map([...result].sort(([a], [b]) => a.localeCompare(b)))
  cache.set(year, sorted)
  return sorted
}

/** Název svátku, nebo null. */
export function holidayName(date: ISODate): string | null {
  return czechHolidays(Number(date.slice(0, 4))).get(date) ?? null
}

export function isWeekend(date: ISODate): boolean {
  const dow = getDay(fromISODate(date))
  return dow === 0 || dow === 6
}

/** Pracovní den = Po–Pá a není svátek. */
export function isWorkday(date: ISODate): boolean {
  return !isWeekend(date) && holidayName(date) === null
}
