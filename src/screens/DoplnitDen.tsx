import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays } from 'date-fns'
import { db } from '../db/db'
import { getDaysInRange, savedDatesSince, trackingStart } from '../db/days'
import { DayEditor, type DayEditorControl } from '../editor/DayEditor'
import { WeekStrip } from '../components/WeekStrip'
import { useToast } from '../components/Toast'
import { fromISODate, toISODate } from '../domain/dates'
import { dayTotals } from '../domain/daySummary'
import {
  defaultFillDate,
  isMissing,
  nextMissingWithin14Days,
  saveDayLabel,
  shortDayLabel,
  weekOf,
} from '../domain/missing'
import type { ISODate } from '../domain/types'
import { useGoBack } from '../lib/useGoBack'
import { useToday } from '../lib/useToday'

const shiftWeek = (date: ISODate, weeks: number) => toISODate(addDays(fromISODate(date), weeks * 7))

/**
 * Doplnit den – celoobrazovkový formulář bez spodní lišty.
 * Týdenní pás + stejný DayEditor jako Pracuj. Den jde předat v adrese (?date=YYYY-MM-DD).
 */
export function DoplnitDen() {
  const goBack = useGoBack()
  const showToast = useToast()
  const today = useToday()
  const [params] = useSearchParams()
  const [selected, setSelected] = useState<ISODate | null>(params.get('date'))
  const [weekAnchor, setWeekAnchor] = useState<ISODate | null>(params.get('date'))
  const editorControl = useRef<DayEditorControl | null>(null)
  /** Koncepty, které existovaly před otevřením obrazovky (Zrušit je nesmaže). */
  const draftsBefore = useRef<Set<ISODate> | null>(null)

  const start = useLiveQuery(() => trackingStart(), [], undefined)

  useEffect(() => {
    db.drafts
      .toCollection()
      .primaryKeys()
      .then((keys) => (draftsBefore.current = new Set(keys)))
  }, [])

  // Výchozí den: nejbližší chybějící, jinak včerejší pracovní den.
  useEffect(() => {
    if (selected || start === undefined) return
    void savedDatesSince(start ?? today).then((saved) => {
      const date = defaultFillDate(today, saved, start)
      setSelected(date)
      setWeekAnchor(date)
    })
  }, [selected, start, today])

  const week = weekOf(weekAnchor ?? today)
  const weekDays = useLiveQuery(() => getDaysInRange(week[0], week[6]), [week[0]])

  if (!selected || start === undefined || !weekDays) return null

  const savedHours = new Map(
    weekDays.map((d) => [d.day.date, dayTotals(d.allocations, d.absences).covered]),
  )
  const savedSet = new Set(savedHours.keys())

  function select(date: ISODate) {
    setSelected(date)
    setWeekAnchor(date)
  }

  async function handleSaved() {
    const from = toISODate(addDays(fromISODate(today), -14))
    const saved = await savedDatesSince(from)
    const next = nextMissingWithin14Days(today, saved, start ?? null, selected!)
    if (next) {
      showToast('Uloženo', { label: `Doplnit další (${shortDayLabel(next)})`, onClick: () => select(next) })
    } else {
      showToast('Den uložen')
      goBack()
    }
  }

  async function handleCancel() {
    editorControl.current?.discardPending()
    const before = draftsBefore.current ?? new Set()
    const keys = await db.drafts.toCollection().primaryKeys()
    await db.drafts.bulkDelete(keys.filter((k) => !before.has(k)))
    goBack()
  }

  return (
    <main className="screen screen--no-tabbar">
      <header className="form-header">
        <button className="text-button form-header__back" onClick={handleCancel}>
          Zrušit
        </button>
        <h1 className="form-header__title">Doplnit den</h1>
      </header>

      <WeekStrip
        week={week}
        selected={selected}
        today={today}
        savedHours={savedHours}
        isMissing={(d) => isMissing(d, today, savedSet, start ?? null)}
        onSelect={select}
        onPrevWeek={() => setWeekAnchor(shiftWeek(week[0], -1))}
        onNextWeek={() => setWeekAnchor(shiftWeek(week[0], 1))}
      />

      <DayEditor
        key={selected}
        date={selected}
        saveLabel={saveDayLabel(selected)}
        onSaved={handleSaved}
        controlRef={editorControl}
      />
    </main>
  )
}
