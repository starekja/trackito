import { db as defaultDb, type TrackitoDB } from './db'
import { newId } from '../lib/id'
import { isValidHours } from '../domain/daySummary'
import { toISODate } from '../domain/dates'
import {
  DEFAULT_SETTINGS,
  type Absence,
  type Allocation,
  type Day,
  type DayInput,
  type Draft,
  type ISODate,
  type Settings,
} from '../domain/types'

// ---------- Nastavení ----------

export async function getSettings(db: TrackitoDB = defaultDb): Promise<Settings> {
  const stored = await db.settings.get('main')
  return { ...DEFAULT_SETTINGS, ...stored }
}

export async function updateSettings(
  changes: Partial<Omit<Settings, 'id'>>,
  db: TrackitoDB = defaultDb,
): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const current = await getSettings(db)
    await db.settings.put({ ...current, ...changes, id: 'main' })
  })
}

// ---------- Uložené dny ----------

export interface StoredDay {
  day: Day
  allocations: Allocation[]
  absences: Absence[]
}

/** Uložený den se všemi záznamy, nebo null. */
export async function getDay(date: ISODate, db: TrackitoDB = defaultDb): Promise<StoredDay | null> {
  const day = await db.days.get(date)
  if (!day) return null
  const [allocations, absences] = await Promise.all([
    db.allocations.where('date').equals(date).sortBy('seq'),
    db.absences.where('date').equals(date).toArray(),
  ])
  return { day, allocations, absences }
}

/** Uložené dny v rozsahu (včetně krajů), seřazené podle data. */
export async function getDaysInRange(
  from: ISODate,
  to: ISODate,
  db: TrackitoDB = defaultDb,
): Promise<StoredDay[]> {
  const [days, allocations, absences] = await Promise.all([
    db.days.where('date').between(from, to, true, true).toArray(),
    db.allocations.where('date').between(from, to, true, true).toArray(),
    db.absences.where('date').between(from, to, true, true).toArray(),
  ])
  return days.map((day) => ({
    day,
    allocations: allocations.filter((a) => a.date === day.date).sort((a, b) => a.seq - b.seq),
    absences: absences.filter((a) => a.date === day.date),
  }))
}

/**
 * Uloží den: nahradí všechny záznamy dne, označí ho jako hotový (`savedAt`)
 * a smaže jeho koncept. Projekty s 0 h se zahodí i s poznámkou.
 * Zapamatuje si poslední pracoviště a začátek práce.
 */
export async function saveDay(input: DayInput, db: TrackitoDB = defaultDb): Promise<void> {
  const allocations: Allocation[] = input.allocations
    .filter((a) => a.hours > 0)
    .map((a) => {
      const note = a.note?.trim()
      return {
        id: newId(),
        date: input.date,
        projectId: a.projectId,
        hours: a.hours,
        seq: a.seq,
        ...(note ? { note } : {}),
      }
    })
  const absences: Absence[] = input.absences
    .filter((a) => a.hours > 0)
    .map((a) => ({ id: newId(), date: input.date, type: a.type, hours: a.hours }))

  for (const r of [...allocations, ...absences]) {
    if (!isValidHours(r.hours)) throw new Error(`Neplatné hodiny: ${r.hours}`)
  }

  await db.transaction(
    'rw',
    [db.days, db.allocations, db.absences, db.drafts, db.settings],
    async () => {
      await db.allocations.where('date').equals(input.date).delete()
      await db.absences.where('date').equals(input.date).delete()
      await db.days.put({
        date: input.date,
        start: input.start,
        workplaceId: input.workplaceId,
        savedAt: new Date(),
      })
      await db.allocations.bulkAdd(allocations)
      await db.absences.bulkAdd(absences)
      await db.drafts.delete(input.date)
      await updateSettings(
        {
          ...(input.workplaceId ? { lastWorkplaceId: input.workplaceId } : {}),
          ...(input.start !== null ? { lastStart: input.start } : {}),
        },
        db,
      )
    },
  )
}

/** Smaže uložený den i jeho koncept. */
export async function deleteDay(date: ISODate, db: TrackitoDB = defaultDb): Promise<void> {
  await db.transaction('rw', [db.days, db.allocations, db.absences, db.drafts], async () => {
    await db.allocations.where('date').equals(date).delete()
    await db.absences.where('date').equals(date).delete()
    await db.days.delete(date)
    await db.drafts.delete(date)
  })
}

/** Data uložených dnů (pro „chybí“ v týdenním pásu a kalendáři). */
export async function savedDates(
  from: ISODate,
  to: ISODate,
  db: TrackitoDB = defaultDb,
): Promise<Set<ISODate>> {
  const keys = await db.days.where('date').between(from, to, true, true).primaryKeys()
  return new Set(keys)
}

/**
 * Začátek evidence: nejstarší uložený den, nebo den založení prvního projektu.
 * Dny před ním se nepovažují za chybějící.
 */
export async function trackingStart(db: TrackitoDB = defaultDb): Promise<ISODate | null> {
  const firstDay = await db.days.orderBy('date').first()
  const projects = await db.projects.toArray()
  const created = projects
    .map((p) => p.createdAt)
    .filter((d): d is Date => d instanceof Date)
    .map((d) => toISODate(d))
    .sort()[0]
  const candidates = [firstDay?.date, created].filter((d): d is ISODate => !!d).sort()
  return candidates[0] ?? null
}

/** Všechna uložená data od `from` (pro hledání chybějících dnů). */
export async function savedDatesSince(from: ISODate, db: TrackitoDB = defaultDb): Promise<Set<ISODate>> {
  return new Set(await db.days.where('date').aboveOrEqual(from).primaryKeys())
}

// ---------- Koncepty ----------

export async function getDraft(date: ISODate, db: TrackitoDB = defaultDb): Promise<Draft | null> {
  return (await db.drafts.get(date)) ?? null
}

/** Průběžně uloží rozdělaný den. Projekty s 0 h zůstávají, pokud mají poznámku. */
export async function putDraft(input: DayInput, db: TrackitoDB = defaultDb): Promise<void> {
  await db.drafts.put({
    date: input.date,
    start: input.start,
    workplaceId: input.workplaceId,
    allocations: input.allocations.filter((a) => a.hours > 0 || !!a.note?.trim()),
    absences: input.absences.filter((a) => a.hours > 0),
    updatedAt: new Date(),
  })
}

export async function deleteDraft(date: ISODate, db: TrackitoDB = defaultDb): Promise<void> {
  await db.drafts.delete(date)
}

// ---------- Projekty se záznamy ----------

export async function projectHasRecords(
  projectId: string,
  db: TrackitoDB = defaultDb,
): Promise<boolean> {
  return (await db.allocations.where('projectId').equals(projectId).count()) > 0
}

/** 3–4 poslední různé poznámky k projektu (pro „Naposledy u projektu“). */
export async function recentNotes(
  projectId: string,
  limit = 4,
  db: TrackitoDB = defaultDb,
): Promise<string[]> {
  const allocations = await db.allocations.where('projectId').equals(projectId).toArray()
  allocations.sort((a, b) => b.date.localeCompare(a.date) || b.seq - a.seq)
  const result: string[] = []
  for (const a of allocations) {
    const note = a.note?.trim()
    if (note && !result.includes(note)) result.push(note)
    if (result.length >= limit) break
  }
  return result
}
