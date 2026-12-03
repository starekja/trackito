/** Hodiny česky bez zbytečných nul: 7.5 → „7,5“, 8 → „8“, 0.25 → „0,25“. */
export function formatHours(hours: number): string {
  const rounded = Math.round(hours * 100) / 100
  return rounded.toLocaleString('cs-CZ', { maximumFractionDigits: 2, useGrouping: false }).replace('−', '-')
}

/** Minuty od půlnoci → „8:00“. */
export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${h}:${String(m).padStart(2, '0')}`
}

/** „8:30“ nebo „08:30“ → 510. Vrací null pro neplatný čas. */
export function parseTime(text: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim())
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  if (h > 23 || m > 59) return null
  return h * 60 + m
}
