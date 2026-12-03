import { describe, expect, it } from 'vitest'
import {
  absenceHoursOf,
  activeAbsenceTypes,
  setAbsenceHours,
  setFullDayVacation,
  emptyDay,
  ensureWorkplace,
  isEmptyDay,
  noteOf,
  resetDay,
  setProjectHours,
  setProjectNote,
  toggleWorkplace,
} from './dayEditorState'
import type { DayInput } from './types'

const base = (): DayInput => ({ ...emptyDay('2026-12-03', 'homeoffice'), start: 480 })
const order = (s: DayInput) =>
  [...s.allocations].sort((a, b) => a.seq - b.seq).map((a) => `${a.projectId}:${a.hours}`)

describe('stav editoru dne', () => {
  it('pořadí na ose = pořadí, v jakém projekty vyjely z nuly', () => {
    let s = base()
    s = setProjectHours(s, 'haptika', 2)
    s = setProjectHours(s, 'ovladace', 3.5)
    s = setProjectHours(s, 'haptika', 2.5) // změna hodin pořadí nemění
    expect(order(s)).toEqual(['haptika:2.5', 'ovladace:3.5'])
  })

  it('stažení na 0 h odstraní projekt, opětovné vytažení ho zařadí na konec', () => {
    let s = base()
    s = setProjectHours(s, 'a', 1)
    s = setProjectHours(s, 'b', 1)
    s = setProjectHours(s, 'a', 0)
    expect(order(s)).toEqual(['b:1'])
    s = setProjectHours(s, 'a', 2)
    expect(order(s)).toEqual(['b:1', 'a:2'])
  })

  it('projekt s poznámkou zůstane s 0 h a po vytažení jde na konec', () => {
    let s = base()
    s = setProjectHours(s, 'a', 1)
    s = { ...s, allocations: s.allocations.map((x) => ({ ...x, note: 'Rozepsáno' })) }
    s = setProjectHours(s, 'b', 1)
    s = setProjectHours(s, 'a', 0)
    expect(s.allocations.find((x) => x.projectId === 'a')).toMatchObject({ hours: 0, note: 'Rozepsáno' })
    s = setProjectHours(s, 'a', 1)
    expect(order(s)).toEqual(['b:1', 'a:1'])
  })

  it('poznámka se uloží oříznutá, prázdný text ji smaže', () => {
    let s = setProjectHours(base(), 'a', 2)
    s = setProjectNote(s, 'a', '  Revize vzorků  ')
    expect(noteOf(s, 'a')).toBe('Revize vzorků')
    s = setProjectNote(s, 'a', '   ')
    expect(noteOf(s, 'a')).toBeUndefined()
    expect(s.allocations[0]).toEqual({ projectId: 'a', hours: 2, seq: 0 })
  })

  it('smazání poznámky u projektu s 0 h ho z konceptu odstraní', () => {
    let s = setProjectHours(base(), 'a', 2)
    s = setProjectNote(s, 'a', 'Rozepsáno')
    s = setProjectHours(s, 'a', 0)
    expect(s.allocations).toHaveLength(1)
    s = setProjectNote(s, 'a', '')
    expect(s.allocations).toHaveLength(0)
  })

  it('poznámku nejde dát projektu, který v den nemá záznam', () => {
    const s = base()
    expect(setProjectNote(s, 'x', 'Něco')).toBe(s)
  })

  it('nepřítomnost: 0–8 h, 0 h ji odstraní', () => {
    let s = setAbsenceHours(emptyDay('2026-12-03', 'homeoffice'), 'doctor', 2.1)
    expect(s.absences).toEqual([{ type: 'doctor', hours: 2 }])
    s = setAbsenceHours(s, 'sick', 9.5)
    expect(absenceHoursOf(s, 'sick')).toBe(8)
    expect(activeAbsenceTypes(s)).toEqual(['doctor', 'sick'])
    s = setAbsenceHours(s, 'doctor', 0)
    expect(activeAbsenceTypes(s)).toEqual(['sick'])
  })

  it('celý den dovolená: 8 h dovolené, projekty na 0 h, poznámka zůstane v konceptu', () => {
    let s = setProjectHours(base(), 'a', 3)
    s = setProjectHours(s, 'b', 2)
    s = setProjectNote(s, 'b', 'Rozepsáno')
    s = setAbsenceHours(s, 'doctor', 1)
    s = setFullDayVacation(s)
    expect(s.absences).toEqual([{ type: 'vacation', hours: 8 }])
    expect(s.allocations).toEqual([{ projectId: 'b', hours: 0, seq: 1, note: 'Rozepsáno' }])
  })

  it('hodiny se zarovnají na čtvrthodiny', () => {
    const s = setProjectHours(base(), 'a', 3.37)
    expect(s.allocations[0].hours).toBe(3.25)
  })

  it('vynulování smaže hodiny, začátek i poznámky, pracoviště zůstane', () => {
    let s = setProjectHours(base(), 'a', 3)
    s = resetDay(s)
    expect(s).toEqual(emptyDay('2026-12-03', 'homeoffice'))
    expect(isEmptyDay(s)).toBe(true)
    expect(isEmptyDay(base())).toBe(false)
  })
})

describe('pracoviště', () => {
  it('celý den dovolená pracoviště odznačí', () => {
    const s = setFullDayVacation(setProjectHours(base(), 'haptika', 2))
    expect(s.workplaceId).toBe('')
    expect(ensureWorkplace(setProjectHours(s, 'haptika', 1), 'homeoffice').workplaceId).toBe('homeoffice')
  })

  it('bez práce jde vybrané pracoviště ťuknutím odznačit', () => {
    let s = setAbsenceHours(base(), 'doctor', 8)
    s = toggleWorkplace(s, 'homeoffice')
    expect(s.workplaceId).toBe('')
    expect(toggleWorkplace(s, 'kancelar').workplaceId).toBe('kancelar')
  })

  it('s prací na projektu odznačit nejde', () => {
    const s = setProjectHours(base(), 'haptika', 2)
    expect(toggleWorkplace(s, 'homeoffice')).toBe(s)
  })

  it('když den bez pracoviště dostane práci, pracoviště se doplní', () => {
    const none = { ...base(), workplaceId: '' }
    expect(ensureWorkplace(none, 'kancelar')).toBe(none) // bez práce beze změny
    const withWork = ensureWorkplace(setProjectHours(none, 'haptika', 1), 'kancelar')
    expect(withWork.workplaceId).toBe('kancelar')
    const chosen = setProjectHours(base(), 'haptika', 1)
    expect(ensureWorkplace(chosen, 'kancelar').workplaceId).toBe('homeoffice')
  })
})
