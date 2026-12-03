import Dexie, { type EntityTable } from 'dexie'
import type {
  Absence,
  Allocation,
  Day,
  Draft,
  Project,
  Settings,
  Workplace,
} from '../domain/types'

export type { Absence, Allocation, Day, Draft, Project, Settings, Workplace }

/**
 * Databáze `trackito` v IndexedDB.
 * Verze 1: projekty a pracoviště.
 * Verze 2: dny, alokace, nepřítomnosti, nastavení a koncepty.
 */
export class TrackitoDB extends Dexie {
  projects!: EntityTable<Project, 'id'>
  workplaces!: EntityTable<Workplace, 'id'>
  days!: EntityTable<Day, 'date'>
  allocations!: EntityTable<Allocation, 'id'>
  absences!: EntityTable<Absence, 'id'>
  settings!: EntityTable<Settings, 'id'>
  drafts!: EntityTable<Draft, 'date'>

  constructor(name = 'trackito') {
    super(name)
    this.version(1).stores({
      projects: 'id, order, archived',
      workplaces: 'id, archived',
    })
    this.version(2).stores({
      days: 'date',
      allocations: 'id, date, projectId',
      absences: 'id, date, type',
      settings: 'id',
      drafts: 'date',
    })
    this.on('populate', (tx) => {
      tx.table('workplaces').bulkAdd(DEFAULT_WORKPLACES)
    })
  }
}

/** Výchozí pracoviště, vloží se při prvním založení databáze. */
export const DEFAULT_WORKPLACES: Workplace[] = [
  { id: 'homeoffice', name: 'Homeoffice', archived: false },
  { id: 'kancelar', name: 'Kancelář', archived: false },
]

export const db = new TrackitoDB()
