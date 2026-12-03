import { buildTimeline } from './timeline'
import { formatHours, formatTime } from './format'
import { fromISODate } from './dates'
import { ABSENCE_TYPES, type AbsenceType, type ISODate, type Settings } from './types'

/** Uložený den, jak ho potřebuje export. */
export interface CsvDay {
  date: ISODate
  start: number | null
  workplaceId: string
  allocations: { projectId: string; hours: number; seq: number; note?: string }[]
  absences: { type: AbsenceType; hours: number }[]
}

export interface CsvContext {
  projectName: (id: string) => string
  workplaceName: (id: string) => string
  settings: Pick<Settings, 'lunchMinutes' | 'lunchThresholdHours' | 'lunchAt'>
}

export const CSV_HEADER = ['datum', 'typ', 'projekt', 'pracoviště', 'hodiny', 'od', 'do', 'poznámka']

/** Hodnota sloupce `typ`. */
export const CSV_TYPE: Record<'work' | AbsenceType, string> = {
  work: 'práce',
  vacation: 'dovolená',
  doctor: 'lékař',
  sick: 'nemoc',
  comp_leave: 'náhradní volno',
}

const BOM = '﻿'
const EOL = '\r\n'

/** 2026-12-03 → „3.12.2026“. */
export function formatCsvDate(date: ISODate): string {
  const d = fromISODate(date)
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`
}

/** Pole do uvozovek, když obsahuje středník, uvozovky nebo konec řádku. */
export function csvField(value: string): string {
  return /[;"\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/**
 * Export uložených dnů do CSV: UTF-8 s BOM, oddělovač středník, desetinná čárka.
 *
 * - Řádky po dnech. V rámci dne nejdřív práce v pořadí na ose (`seq`), pak nepřítomnosti.
 * - Od–do se počítají přes `buildTimeline`. Projekt rozdělený obědem je jeden řádek
 *   (od = začátek prvního úseku, do = konec posledního).
 * - U nepřítomností zůstanou projekt, pracoviště, od a do prázdné.
 */
export function buildCsv(days: CsvDay[], ctx: CsvContext): string {
  const rows: string[][] = [CSV_HEADER]
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date))

  for (const day of sorted) {
    const date = formatCsvDate(day.date)
    const work = day.allocations.filter((a) => a.hours > 0).sort((a, b) => a.seq - b.seq)
    const timeline = buildTimeline(day.start, work, ctx.settings)

    for (const a of work) {
      const parts = timeline?.segments.filter((s) => s.kind === 'work' && s.projectId === a.projectId) ?? []
      const from = parts.length ? formatTime(parts[0].from) : ''
      const to = parts.length ? formatTime(parts[parts.length - 1].to) : ''
      rows.push([
        date,
        CSV_TYPE.work,
        ctx.projectName(a.projectId),
        ctx.workplaceName(day.workplaceId),
        formatHours(a.hours),
        from,
        to,
        a.note ?? '',
      ])
    }

    for (const type of ABSENCE_TYPES) {
      const hours = day.absences.filter((a) => a.type === type).reduce((s, a) => s + a.hours, 0)
      if (hours > 0) rows.push([date, CSV_TYPE[type], '', '', formatHours(hours), '', '', ''])
    }
  }

  return BOM + rows.map((r) => r.map(csvField).join(';')).join(EOL) + EOL
}

/** Název souboru podle období, např. trackito-2026-11.csv. */
export function csvFileName(period: string): string {
  return `trackito-${period}.csv`
}
