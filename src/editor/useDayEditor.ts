import { useCallback, useEffect, useRef, useState } from 'react'
import { db } from '../db/db'
import { deleteDay, deleteDraft, getDay, getDraft, getSettings, putDraft, saveDay } from '../db/days'
import {
  emptyDay,
  ensureWorkplace,
  isEmptyDay,
  resetDay,
  setAbsenceHours,
  setFullDayVacation,
  setProjectHours,
  setProjectNote,
  toggleWorkplace,
} from '../domain/dayEditorState'
import { NO_WORKPLACE, type AbsenceType, type DayInput, type ISODate } from '../domain/types'

/**
 * - 'draft': den ještě není uložený, změny se průběžně ukládají jako koncept.
 * - 'saved': den je uložený, změny se zapisují rovnou do uložených záznamů.
 */
export type EditorMode = 'draft' | 'saved'

const AUTOSAVE_MS = 400

/** Naposledy použité aktivní pracoviště (předvýběr nového dne). */
async function defaultWorkplace(): Promise<string> {
  const settings = await getSettings()
  const active = (await db.workplaces.toArray()).filter((w) => !w.archived)
  return active.some((w) => w.id === settings.lastWorkplaceId)
    ? settings.lastWorkplaceId
    : (active[0]?.id ?? settings.lastWorkplaceId)
}

async function loadDay(date: ISODate): Promise<{ state: DayInput; mode: EditorMode }> {
  const draft = await getDraft(date)
  if (draft) {
    const { updatedAt: _ignored, ...state } = draft
    return { state, mode: 'draft' }
  }
  const saved = await getDay(date)
  if (saved) {
    return {
      mode: 'saved',
      state: {
        date,
        start: saved.day.start,
        workplaceId: saved.day.workplaceId,
        allocations: saved.allocations.map(({ projectId, hours, seq, note }) => ({
          projectId,
          hours,
          seq,
          ...(note ? { note } : {}),
        })),
        absences: saved.absences.map(({ type, hours }) => ({ type, hours })),
      },
    }
  }
  return { state: emptyDay(date, await defaultWorkplace()), mode: 'draft' }
}

async function persist(state: DayInput, mode: EditorMode) {
  if (mode === 'saved') await saveDay(state)
  else if (isEmptyDay(state)) await deleteDraft(state.date)
  else await putDraft(state)
}

/** Stav a akce editoru jednoho dne (sdílí Pracuj i Doplnit den). */
export function useDayEditor(date: ISODate) {
  const [state, setState] = useState<DayInput | null>(null)
  const [mode, setMode] = useState<EditorMode>('draft')

  // Neuložená změna čekající na průběžné uložení.
  const pending = useRef<{ state: DayInput; mode: EditorMode } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  // Pracoviště, které se vybere, když den bez pracoviště dostane práci:
  // naposledy vybrané v tomto dni, jinak naposledy použité.
  const fallbackWorkplace = useRef<string>(NO_WORKPLACE)

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    const p = pending.current
    pending.current = null
    if (p) await persist(p.state, p.mode)
  }, [])

  useEffect(() => {
    let cancelled = false
    setState(null)
    loadDay(date).then((r) => {
      if (cancelled) return
      fallbackWorkplace.current = r.state.workplaceId
      if (r.state.workplaceId === NO_WORKPLACE) {
        void defaultWorkplace().then((id) => {
          if (!cancelled && fallbackWorkplace.current === NO_WORKPLACE) fallbackWorkplace.current = id
        })
      }
      setState(r.state)
      setMode(r.mode)
    })
    return () => {
      cancelled = true
    }
  }, [date])

  // Uložit rozdělanou změnu při zavření aplikace nebo odchodu z obrazovky.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flush()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onHide)
      void flush()
    }
  }, [flush])

  const update = useCallback(
    (fn: (s: DayInput) => DayInput) => {
      setState((prev) => {
        if (!prev) return prev
        const next = fn(prev)
        if (next !== prev) {
          pending.current = { state: next, mode }
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => void flush(), AUTOSAVE_MS)
        }
        return next
      })
    },
    [mode, flush],
  )

  const setHours = useCallback(
    (projectId: string, hours: number) => update((s) => ensureWorkplace(setProjectHours(s, projectId, hours), fallbackWorkplace.current)),
    [update],
  )
  const setNote = useCallback(
    (projectId: string, note: string) => update((s) => setProjectNote(s, projectId, note)),
    [update],
  )
  const setAbsence = useCallback(
    (type: AbsenceType, hours: number) => update((s) => setAbsenceHours(s, type, hours)),
    [update],
  )
  const fullDayVacation = useCallback(() => update(setFullDayVacation), [update])
  const setStart = useCallback((start: number) => update((s) => ({ ...s, start })), [update])
  const selectWorkplace = useCallback(
    (workplaceId: string) => {
      fallbackWorkplace.current = workplaceId
      update((s) => toggleWorkplace(s, workplaceId))
    },
    [update],
  )

  /** Zahodit neuloženou změnu čekající na průběžné uložení (Zrušit v Doplnit den). */
  const discardPending = useCallback(() => {
    window.clearTimeout(timer.current)
    pending.current = null
  }, [])

  /** Vynulovat den. U uloženého dne smaže i uložené záznamy. */
  const reset = useCallback(async () => {
    if (!state) return
    window.clearTimeout(timer.current)
    pending.current = null
    if (mode === 'saved') await deleteDay(state.date)
    else await deleteDraft(state.date)
    setMode('draft')
    setState(resetDay(state))
  }, [state, mode])

  /** Uložit den (označí ho jako hotový). */
  const save = useCallback(async () => {
    if (!state) return
    window.clearTimeout(timer.current)
    pending.current = null
    await saveDay(state)
    setMode('saved')
  }, [state])

  return { state, mode, setHours, setNote, setAbsence, fullDayVacation, setStart, selectWorkplace, reset, save, discardPending }
}
