import Dexie, { type EntityTable } from 'dexie'

export interface Project {
  id: string
  name: string
  color: string
  archived: boolean
  order: number
  createdAt: Date
}

export interface Workplace {
  id: string
  name: string
  archived: boolean
}

/**
 * Databáze `trackito` v IndexedDB.
 * Verze 1: projekty a pracoviště (fáze 1). Dny, alokace, nepřítomnosti
 * a nastavení přibydou ve fázi 2 jako další verze schématu.
 */
export class TrackitoDB extends Dexie {
  projects!: EntityTable<Project, 'id'>
  workplaces!: EntityTable<Workplace, 'id'>

  constructor(name = 'trackito') {
    super(name)
    this.version(1).stores({
      projects: 'id, order, archived',
      workplaces: 'id, archived',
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
