import { useCallback, useEffect, useRef, useState } from 'react'
import { db } from '../db/db'
import { deleteDay, deleteDraft, getDay, getDraft, getSettings, putDraft, saveDay } from '../db/days'
import {
  emptyDay,
  isEmptyDay,
  resetDay,
  setAbsenceHours,
  setFullDayVacation,
  setProjectHours,
  setProjectNote,
} from '../domain/dayEditorState'
import type { AbsenceType, DayInput, ISODate } from '../domain/types'

/**
 * - 'draft': den ještě není uložený, změny se průběžně ukládají jako koncept.
 * - 'saved': den je uložený, změny se zapisují rovnou do uložených záznamů.
 */
export type EditorMode = 'draft' | 'saved'

const AUTOSAVE_MS = 400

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
  const settings = await getSettings()
  const workplaces = await db.workplaces.toArray()
  const active = workplaces.filter((w) => !w.archived)
  const workplaceId = active.some((w) => w.id === settings.lastWorkplaceId)
    ? settings.lastWorkplaceId
    : (active[0]?.id ?? settings.lastWorkplaceId)
  return { state: emptyDay(date, workplaceId), mode: 'draft' }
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
    (projectId: string, hours: number) => update((s) => setProjectHours(s, projectId, hours)),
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
  const setWorkplace = useCallback(
    (workplaceId: string) => update((s) => ({ ...s, workplaceId })),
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

  return { state, mode, setHours, setNote, setAbsence, fullDayVacation, setStart, setWorkplace, reset, save, discardPending }
}
