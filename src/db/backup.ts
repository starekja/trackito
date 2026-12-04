import { db as defaultDb, type TrackitoDB } from './db'
import type { Absence, Allocation, Day, Draft, OvertimeCarry, Project, Settings, Workplace } from '../domain/types'

export const BACKUP_APP = 'trackito'
/** 2: přidané přepsané převody přesčasů (záloha verze 1 je nemá). */
export const BACKUP_VERSION = 2

/** Záloha celé databáze `trackito` (soubor JSON). */
export interface Backup {
  app: typeof BACKUP_APP
  version: number
  exportedAt: string
  data: {
    projects: Project[]
    workplaces: Workplace[]
    days: Day[]
    allocations: Allocation[]
    absences: Absence[]
    settings: Settings[]
    drafts: Draft[]
    overtimeCarry: OvertimeCarry[]
  }
}

const TABLES = ['projects', 'workplaces', 'days', 'allocations', 'absences', 'settings', 'drafts', 'overtimeCarry'] as const
/** Tabulky, které ve starší záloze chybět smí. */
const OPTIONAL: readonly string[] = ['overtimeCarry']

/** Načte celou databázi do zálohy. */
export async function createBackup(db: TrackitoDB = defaultDb, now = new Date()): Promise<Backup> {
  const [projects, workplaces, days, allocations, absences, settings, drafts, overtimeCarry] = await Promise.all([
    db.projects.toArray(),
    db.workplaces.toArray(),
    db.days.toArray(),
    db.allocations.toArray(),
    db.absences.toArray(),
    db.settings.toArray(),
    db.drafts.toArray(),
    db.overtimeCarry.toArray(),
  ])
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    data: { projects, workplaces, days, allocations, absences, settings, drafts, overtimeCarry },
  }
}

export function backupToJson(backup: Backup): string {
  return JSON.stringify(backup, null, 2)
}

/** Název souboru, např. trackito-zaloha-2026-12-03.json. */
export function backupFileName(date: string): string {
  return `trackito-zaloha-${date}.json`
}

const asDate = (v: unknown): Date | null => (v ? new Date(v as string) : null)

/**
 * Přečte a zkontroluje soubor zálohy. Data (Date) se z textu převedou zpět.
 * Při chybě vyhodí Error s českou hláškou.
 */
export function parseBackup(text: string): Backup {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('Soubor není platný JSON.')
  }
  const b = raw as Partial<Backup> | null
  if (!b || b.app !== BACKUP_APP || typeof b.data !== 'object' || !b.data) {
    throw new Error('Soubor není záloha Trackito.')
  }
  if (typeof b.version !== 'number' || b.version > BACKUP_VERSION) {
    throw new Error('Záloha je z novější verze aplikace.')
  }
  for (const table of TABLES) {
    if (!Array.isArray(b.data[table]) && !OPTIONAL.includes(table)) throw new Error('Záloha je neúplná.')
  }
  const d = b.data
  return {
    app: BACKUP_APP,
    version: b.version,
    exportedAt: String(b.exportedAt ?? ''),
    data: {
      projects: d.projects.map((p) => ({ ...p, createdAt: asDate(p.createdAt) ?? new Date() })),
      workplaces: d.workplaces,
      days: d.days.map((day) => ({ ...day, savedAt: asDate(day.savedAt) })),
      allocations: d.allocations,
      absences: d.absences,
      settings: d.settings,
      drafts: d.drafts.map((dr) => ({ ...dr, updatedAt: asDate(dr.updatedAt) ?? new Date() })),
      overtimeCarry: d.overtimeCarry ?? [],
    },
  }
}

/** Obnova: smaže všechna data v aplikaci a nahraje zálohu (vše v jedné transakci). */
export async function restoreBackup(backup: Backup, db: TrackitoDB = defaultDb): Promise<void> {
  const tables = TABLES.map((t) => db.table(t))
  await db.transaction('rw', tables, async () => {
    for (const t of tables) await t.clear()
    for (const name of TABLES) await db.table(name).bulkAdd(backup.data[name])
  })
}
