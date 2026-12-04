import { db as defaultDb, type TrackitoDB } from './db'
import type { MonthKey } from '../domain/overtime'

/** Přepsané převody přesčasů (klíč = měsíc, do kterého se převádí). */
export async function getCarryOverrides(db: TrackitoDB = defaultDb): Promise<Map<MonthKey, number>> {
  const rows = await db.overtimeCarry.toArray()
  return new Map(rows.map((r) => [r.month, r.hours]))
}

/** Přepíše převod do měsíce. */
export async function setCarryOverride(month: MonthKey, hours: number, db: TrackitoDB = defaultDb): Promise<void> {
  await db.overtimeCarry.put({ month, hours })
}

/** Vrátí vypočtený převod (smaže přepsaný). */
export async function clearCarryOverride(month: MonthKey, db: TrackitoDB = defaultDb): Promise<void> {
  await db.overtimeCarry.delete(month)
}
