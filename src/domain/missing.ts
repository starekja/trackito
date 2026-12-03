import { addDays, format, startOfISOWeek } from 'date-fns'
import { cs } from 'date-fns/locale'
import { fromISODate, toISODate } from './dates'
import { isWorkday } from './holidays'
import type { ISODate } from './types'

/**
 * Den „chybí“ = pracovní den v minulosti bez uloženého záznamu.
 * Dny před začátkem evidence (`trackingStart`) nechybí.
 */
export function isMissing(
  date: ISODate,
  today: ISODate,
  saved: Set<ISODate>,
  trackingStart: ISODate | null,
): boolean {
  if (trackingStart && date < trackingStart) return false
  return date < today && isWorkday(date) && !saved.has(date)
}

/** Předchozí pracovní den před `date`. */
export function previousWorkday(date: ISODate): ISODate {
  let d = fromISODate(date)
  do d = addDays(d, -1)
  while (!isWorkday(toISODate(d)))
  return toISODate(d)
}

/** Chybějící dny od nejnovějšího po nejstarší, v rozsahu (od včetně, dnes vyloučeně). */
export function missingDays(
  from: ISODate,
  today: ISODate,
  saved: Set<ISODate>,
  trackingStart: ISODate | null,
  exclude: ISODate[] = [],
): ISODate[] {
  const result: ISODate[] = []
  for (let d = addDays(fromISODate(today), -1); toISODate(d) >= from; d = addDays(d, -1)) {
    const iso = toISODate(d)
    if (!exclude.includes(iso) && isMissing(iso, today, saved, trackingStart)) result.push(iso)
  }
  return result
}

/**
 * Výchozí den v Doplnit den: nejbližší minulý pracovní den, kterému chybí hodiny
 * (hledá se až k začátku evidence). Když žádný nechybí, včerejší pracovní den.
 */
export function defaultFillDate(
  today: ISODate,
  saved: Set<ISODate>,
  trackingStart: ISODate | null,
): ISODate {
  const from = trackingStart ?? previousWorkday(today)
  return missingDays(from, today, saved, trackingStart)[0] ?? previousWorkday(today)
}

/** Další chybějící den za posledních 14 dní (kromě právě uloženého), nebo null. */
export function nextMissingWithin14Days(
  today: ISODate,
  saved: Set<ISODate>,
  trackingStart: ISODate | null,
  justSaved: ISODate,
): ISODate | null {
  const from = toISODate(addDays(fromISODate(today), -14))
  return missingDays(from, today, saved, trackingStart, [justSaved])[0] ?? null
}

/** Pondělí až neděle týdne, do kterého datum patří. */
export function weekOf(date: ISODate): ISODate[] {
  const monday = startOfISOWeek(fromISODate(date))
  return Array.from({ length: 7 }, (_, i) => toISODate(addDays(monday, i)))
}

/** Zkratka dne: Po, Út, St, Čt, Pá, So, Ne. */
export function dayAbbr(date: ISODate): string {
  const abbr = format(fromISODate(date), 'EEEEEE', { locale: cs })
  return abbr.charAt(0).toUpperCase() + abbr.slice(1)
}

const ACCUSATIVE = ['neděli', 'pondělí', 'úterý', 'středu', 'čtvrtek', 'pátek', 'sobotu']

/** Text tlačítka, např. „Uložit středu 2. 12.“. */
export function saveDayLabel(date: ISODate): string {
  const d = fromISODate(date)
  return `Uložit ${ACCUSATIVE[d.getDay()]} ${d.getDate()}. ${d.getMonth() + 1}.`
}

/** Krátké označení dne do toastu, např. „Po 30. 11.“. */
export function shortDayLabel(date: ISODate): string {
  const d = fromISODate(date)
  return `${dayAbbr(date)} ${d.getDate()}. ${d.getMonth() + 1}.`
}
