import { formatHours, formatTime, parseTime } from './format'

export type WorkTimeField = 'dailyNetHours' | 'lunchMinutes' | 'lunchThresholdHours' | 'lunchAt'

export interface WorkTimeFieldDef {
  field: WorkTimeField
  label: string
  /** Vysvětlení v panelu. */
  hint: string
  unit: 'h' | 'min' | 'time'
  min: number
  max: number
}

/** Položky sekce Pracovní doba v Nastav. */
export const WORK_TIME_FIELDS: WorkTimeFieldDef[] = [
  {
    field: 'dailyNetHours',
    label: 'Denní úvazek',
    hint: 'Čistá práce za den bez oběda. Platí i zpětně pro fond a přesčasy.',
    unit: 'h',
    min: 1,
    max: 12,
  },
  {
    field: 'lunchMinutes',
    label: 'Délka oběda',
    hint: 'Oběd se vloží do časové osy a posune konec dne. Od hodin se neodečítá.',
    unit: 'min',
    min: 0,
    max: 120,
  },
  {
    field: 'lunchThresholdHours',
    label: 'Oběd od',
    hint: 'Oběd se vloží, jen když je práce za den víc než tolik hodin.',
    unit: 'h',
    min: 0,
    max: 12,
  },
  {
    field: 'lunchAt',
    label: 'Čas oběda',
    hint: 'Když osa protne tento čas, oběd se vloží sem. Jinak po 4 h práce.',
    unit: 'time',
    min: 0,
    max: 23 * 60 + 59,
  },
]

/** Hodnota pro zobrazení: „8 h“, „30 min“, „12:00“. */
export function formatWorkTime(def: WorkTimeFieldDef, value: number): string {
  if (def.unit === 'time') return formatTime(value)
  if (def.unit === 'min') return `${value} min`
  return `${formatHours(value)} h`
}

/** Hodnota do textového pole (bez jednotky): „7,5“, „30“, „12:00“. */
export function workTimeInput(def: WorkTimeFieldDef, value: number): string {
  if (def.unit === 'time') return formatTime(value).padStart(5, '0')
  if (def.unit === 'min') return String(value)
  return formatHours(value)
}

/**
 * Přečte zadání z pole. Hodiny po 0,25 h („7,5“ i „7.5“), minuty celé, čas „12:00“.
 * Vrací hodnotu, nebo chybovou hlášku.
 */
export function parseWorkTime(
  def: WorkTimeFieldDef,
  text: string,
): { value: number } | { error: string } {
  const range =
    def.unit === 'time'
      ? ''
      : ` (${formatWorkTime(def, def.min)} až ${formatWorkTime(def, def.max)})`

  if (def.unit === 'time') {
    const value = parseTime(text)
    return value === null ? { error: 'Zadej čas, např. 12:00.' } : { value }
  }

  const normalized = text.trim().replace(',', '.')
  const value = Number(normalized)
  if (!normalized || !Number.isFinite(value)) return { error: `Zadej číslo${range}.` }
  if (value < def.min || value > def.max) return { error: `Mimo rozsah${range}.` }
  if (def.unit === 'min') {
    return Number.isInteger(value) ? { value } : { error: 'Zadej celé minuty.' }
  }
  return Number.isInteger(value * 4) ? { value } : { error: 'Hodiny zadávej po 0,25 h.' }
}

