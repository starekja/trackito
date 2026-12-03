import { MAX_ABSENCE_HOURS, snapHours } from './daySummary'
import { ABSENCE_TYPES, FULL_DAY_ABSENCE_HOURS, NO_WORKPLACE, type AbsenceType, type DayInput } from './types'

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

/**
 * Nastaví (nebo prázdným textem smaže) poznámku projektu.
 * Projekt s 0 h bez poznámky z konceptu zmizí.
 */
export function setProjectNote(state: DayInput, projectId: string, rawNote: string): DayInput {
  const note = rawNote.trim()
  const existing = state.allocations.find((a) => a.projectId === projectId)
  if (!existing) return state

  if (!note && existing.hours === 0) {
    return { ...state, allocations: state.allocations.filter((a) => a.projectId !== projectId) }
  }
  const allocations = state.allocations.map((a) => {
    if (a.projectId !== projectId) return a
    const { note: _old, ...rest } = a
    return note ? { ...rest, note } : rest
  })
  return { ...state, allocations }
}

export function noteOf(state: DayInput, projectId: string): string | undefined {
  return state.allocations.find((a) => a.projectId === projectId)?.note
}

export function hoursOf(state: DayInput, projectId: string): number {
  return state.allocations.find((a) => a.projectId === projectId)?.hours ?? 0
}

export function absenceHoursOf(state: DayInput, type: AbsenceType): number {
  return state.absences.find((a) => a.type === type)?.hours ?? 0
}

/** Nastaví hodiny nepřítomnosti (0–8 h). 0 h nepřítomnost odstraní. */
export function setAbsenceHours(state: DayInput, type: AbsenceType, rawHours: number): DayInput {
  const hours = snapHours(rawHours, MAX_ABSENCE_HOURS)
  if (absenceHoursOf(state, type) === hours) return state
  const others = state.absences.filter((a) => a.type !== type)
  return { ...state, absences: hours > 0 ? [...others, { type, hours }] : others }
}

/**
 * Celý den dovolená: 8 h dovolené, ostatní nepřítomnosti pryč, projekty na 0 h
 * (poznámky zůstávají v konceptu) a den bez pracoviště.
 */
export function setFullDayVacation(state: DayInput): DayInput {
  return {
    ...state,
    workplaceId: NO_WORKPLACE,
    allocations: state.allocations.filter((a) => !!a.note?.trim()).map((a) => ({ ...a, hours: 0 })),
    absences: [{ type: 'vacation', hours: FULL_DAY_ABSENCE_HOURS }],
  }
}

/** Nepřítomnosti s hodinami v pevném pořadí (Dovolená, Lékař, Nemoc, Náhradní volno). */
export function activeAbsenceTypes(state: DayInput): AbsenceType[] {
  return ABSENCE_TYPES.filter((t) => absenceHoursOf(state, t) > 0)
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

/** Má den hodiny na některém projektu? */
export function hasWork(state: DayInput): boolean {
  return state.allocations.some((a) => a.hours > 0)
}

/**
 * Ťuknutí na pilulku pracoviště: vybere ho. Ťuknutí na už vybrané ho odznačí,
 * ale jen když den nemá práci na projektech (den jen s nepřítomností).
 */
export function toggleWorkplace(state: DayInput, workplaceId: string): DayInput {
  if (state.workplaceId !== workplaceId) return { ...state, workplaceId }
  return hasWork(state) ? state : { ...state, workplaceId: NO_WORKPLACE }
}

/** Den s prací musí mít pracoviště: když chybí, doplní se `fallback`. */
export function ensureWorkplace(state: DayInput, fallback: string): DayInput {
  return state.workplaceId === NO_WORKPLACE && hasWork(state) ? { ...state, workplaceId: fallback } : state
}

export function emptyDay(date: string, workplaceId: string): DayInput {
  return { date, start: null, workplaceId, allocations: [], absences: [] }
}
