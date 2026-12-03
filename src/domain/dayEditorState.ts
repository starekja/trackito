import { snapHours } from './daySummary'
import type { DayInput } from './types'

/** Další volné pořadí na časové ose. */
function nextSeq(state: DayInput): number {
  return state.allocations.reduce((max, a) => Math.max(max, a.seq), -1) + 1
}

/**
 * Nastaví hodiny projektu.
 * - Projekt, který vyjede z 0 h, se zařadí na konec osy (nové `seq`).
 * - Projekt stažený na 0 h zmizí, ale s poznámkou zůstane v konceptu s 0 h.
 */
export function setProjectHours(state: DayInput, projectId: string, rawHours: number): DayInput {
  const hours = snapHours(rawHours)
  const existing = state.allocations.find((a) => a.projectId === projectId)

  if (!existing) {
    if (hours === 0) return state
    return { ...state, allocations: [...state.allocations, { projectId, hours, seq: nextSeq(state) }] }
  }
  if (existing.hours === hours) return state

  let allocations
  if (hours === 0 && !existing.note?.trim()) {
    allocations = state.allocations.filter((a) => a.projectId !== projectId)
  } else {
    const seq = existing.hours === 0 ? nextSeq(state) : existing.seq
    allocations = state.allocations.map((a) => (a.projectId === projectId ? { ...a, hours, seq } : a))
  }
  return { ...state, allocations }
}

export function hoursOf(state: DayInput, projectId: string): number {
  return state.allocations.find((a) => a.projectId === projectId)?.hours ?? 0
}

/** Vynulovat: smaže hodiny, nepřítomnosti, začátek i poznámky. Pracoviště zůstává. */
export function resetDay(state: DayInput): DayInput {
  return { ...state, start: null, allocations: [], absences: [] }
}

/** Den bez hodin, nepřítomností a začátku. */
export function isEmptyDay(state: DayInput): boolean {
  return (
    state.start === null &&
    state.absences.every((a) => a.hours === 0) &&
    state.allocations.every((a) => a.hours === 0 && !a.note?.trim())
  )
}

export function emptyDay(date: string, workplaceId: string): DayInput {
  return { date, start: null, workplaceId, allocations: [], absences: [] }
}
