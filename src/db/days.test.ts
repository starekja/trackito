import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { TrackitoDB } from './db'
import {
  deleteDay,
  getDay,
  getDaysInRange,
  getDraft,
  getSettings,
  projectHasRecords,
  putDraft,
  recentNotes,
  saveDay,
  savedDates,
  trackingStart,
} from './days'
import { addProject, deleteProject } from './catalog'
import { DEFAULT_SETTINGS, type DayInput } from '../domain/types'

let db: TrackitoDB

beforeEach(async () => {
  db = new TrackitoDB('test-' + Math.random())
  await db.open()
})

afterEach(async () => {
  await db.delete()
})

const day = (overrides: Partial<DayInput> = {}): DayInput => ({
  date: '2026-12-02',
  start: 510,
  workplaceId: 'kancelar',
  allocations: [
    { projectId: 'ovladace', hours: 4, seq: 0 },
    { projectId: 'haptika', hours: 0, seq: 1, note: 'Zahodí se' },
    { projectId: 'inovace', hours: 2, seq: 2, note: ' Workshop ' },
  ],
  absences: [],
  ...overrides,
})

describe('nastavení', () => {
  it('bez uložení vrací výchozí hodnoty', async () => {
    expect(await getSettings(db)).toEqual(DEFAULT_SETTINGS)
  })
})

describe('uložení dne', () => {
  it('uloží den, zahodí projekt s 0 h i s poznámkou a ořízne poznámku', async () => {
    await saveDay(day(), db)
    const stored = (await getDay('2026-12-02', db))!
    expect(stored.day.savedAt).toBeInstanceOf(Date)
    expect(stored.day.start).toBe(510)
    expect(stored.allocations.map((a) => [a.projectId, a.hours, a.note])).toEqual([
      ['ovladace', 4, undefined],
      ['inovace', 2, 'Workshop'],
    ])
  })

  it('opakované uložení záznamy nahradí, nezdvojí', async () => {
    await saveDay(day(), db)
    await saveDay(
      day({
        allocations: [{ projectId: 'rezie', hours: 1.5, seq: 0 }],
        absences: [{ type: 'doctor', hours: 2 }],
      }),
      db,
    )
    const stored = (await getDay('2026-12-02', db))!
    expect(stored.allocations.map((a) => a.projectId)).toEqual(['rezie'])
    expect(stored.absences.map((a) => [a.type, a.hours])).toEqual([['doctor', 2]])
  })

  it('zapamatuje si poslední pracoviště a začátek', async () => {
    await saveDay(day(), db)
    const s = await getSettings(db)
    expect(s.lastWorkplaceId).toBe('kancelar')
    expect(s.lastStart).toBe(510)
  })

  it('den bez pracoviště nepřepíše poslední pracoviště', async () => {
    await saveDay(day(), db)
    await saveDay({ date: '2026-12-04', start: null, workplaceId: '', allocations: [], absences: [{ type: 'vacation', hours: 8 }] }, db)
    expect((await getSettings(db)).lastWorkplaceId).toBe('kancelar')
  })

  it('odmítne neplatné hodiny', async () => {
    await expect(
      saveDay(day({ allocations: [{ projectId: 'a', hours: 1.1, seq: 0 }] }), db),
    ).rejects.toThrow()
    expect(await getDay('2026-12-02', db)).toBeNull()
  })

  it('uložení smaže koncept dne', async () => {
    await putDraft(day(), db)
    expect(await getDraft('2026-12-02', db)).not.toBeNull()
    await saveDay(day(), db)
    expect(await getDraft('2026-12-02', db)).toBeNull()
  })

  it('smazání dne odstraní i záznamy', async () => {
    await saveDay(day({ absences: [{ type: 'vacation', hours: 8 }] }), db)
    await deleteDay('2026-12-02', db)
    expect(await getDay('2026-12-02', db)).toBeNull()
    expect(await db.allocations.count()).toBe(0)
    expect(await db.absences.count()).toBe(0)
  })

  it('dny v rozsahu a seznam uložených dat', async () => {
    await saveDay(day({ date: '2026-11-30' }), db)
    await saveDay(day({ date: '2026-12-02' }), db)
    await saveDay(day({ date: '2026-12-10' }), db)
    const range = await getDaysInRange('2026-11-30', '2026-12-06', db)
    expect(range.map((d) => d.day.date)).toEqual(['2026-11-30', '2026-12-02'])
    expect(range[0].allocations).toHaveLength(2)
    expect([...(await savedDates('2026-12-01', '2026-12-31', db))]).toEqual(['2026-12-02', '2026-12-10'])
  })
})

describe('začátek evidence', () => {
  it('bez dat je null, jinak nejstarší z prvního uloženého dne a založení projektu', async () => {
    expect(await trackingStart(db)).toBeNull()
    await saveDay(day({ date: '2026-11-20' }), db)
    expect(await trackingStart(db)).toBe('2026-11-20')
    await db.projects.add({
      id: 'p',
      name: 'P',
      color: '#111111',
      archived: false,
      order: 0,
      createdAt: new Date(2026, 10, 2),
    })
    expect(await trackingStart(db)).toBe('2026-11-02')
  })
})

describe('koncept', () => {
  it('drží projekt s 0 h, pokud má poznámku', async () => {
    await putDraft(
      day({
        allocations: [
          { projectId: 'a', hours: 0, seq: 0, note: 'Rozepsáno' },
          { projectId: 'b', hours: 0, seq: 1 },
          { projectId: 'c', hours: 1, seq: 2 },
        ],
      }),
      db,
    )
    const draft = (await getDraft('2026-12-02', db))!
    expect(draft.allocations.map((a) => a.projectId)).toEqual(['a', 'c'])
  })
})

describe('projekty se záznamy', () => {
  it('projekt se záznamy nejde smazat', async () => {
    const p = await addProject({ name: 'Haptika', color: '#3E5C76' }, db)
    expect(await projectHasRecords(p.id, db)).toBe(false)
    await saveDay(day({ allocations: [{ projectId: p.id, hours: 2, seq: 0 }] }), db)
    expect(await projectHasRecords(p.id, db)).toBe(true)
    await expect(deleteProject(p.id, db)).rejects.toThrow()
  })

  it('naposledy použité poznámky: nejnovější první, bez duplicit, max 4', async () => {
    const notes = ['Měření haptiky', 'Report', 'Měření haptiky', 'Příprava demonstrátoru', 'Workshop', 'Starší']
    for (let i = 0; i < notes.length; i++) {
      await saveDay(
        day({
          date: `2026-11-${String(20 - i).padStart(2, '0')}`,
          allocations: [{ projectId: 'haptika', hours: 1, seq: 0, note: notes[i] }],
        }),
        db,
      )
    }
    expect(await recentNotes('haptika', 4, db)).toEqual([
      'Měření haptiky',
      'Report',
      'Příprava demonstrátoru',
      'Workshop',
    ])
  })
})
