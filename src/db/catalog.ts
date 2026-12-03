import { db as defaultDb, type Project, type TrackitoDB, type Workplace } from './db'
import { newId } from '../lib/id'
import { PROJECT_COLORS } from '../lib/colors'

// ---------- Projekty ----------

/** Projekty seřazené podle pořadí v seznamu táhel. */
export async function listProjects(db: TrackitoDB = defaultDb): Promise<Project[]> {
  return db.projects.orderBy('order').toArray()
}

/** Barva, která se mezi aktivními projekty použila nejméně (pro nový projekt). */
export function suggestColor(projects: Project[]): string {
  const active = projects.filter((p) => !p.archived)
  let best: string = PROJECT_COLORS[0]
  let bestCount = Infinity
  for (const c of PROJECT_COLORS) {
    const count = active.filter((p) => p.color === c).length
    if (count < bestCount) {
      best = c
      bestCount = count
    }
  }
  return best
}

export async function addProject(
  input: { name: string; color: string },
  db: TrackitoDB = defaultDb,
): Promise<Project> {
  const last = await db.projects.orderBy('order').last()
  const project: Project = {
    id: newId(),
    name: input.name.trim(),
    color: input.color,
    archived: false,
    order: last ? last.order + 1 : 0,
    createdAt: new Date(),
  }
  await db.projects.add(project)
  return project
}

export async function updateProject(
  id: string,
  changes: Partial<Pick<Project, 'name' | 'color'>>,
  db: TrackitoDB = defaultDb,
): Promise<void> {
  const patch = { ...changes }
  if (patch.name !== undefined) patch.name = patch.name.trim()
  await db.projects.update(id, patch)
}

/**
 * Posune aktivní projekt v pořadí o jedno místo nahoru (-1) nebo dolů (+1).
 * Archivované projekty se přeskakují.
 */
export async function moveProject(
  id: string,
  direction: -1 | 1,
  db: TrackitoDB = defaultDb,
): Promise<void> {
  await db.transaction('rw', db.projects, async () => {
    const active = (await db.projects.orderBy('order').toArray()).filter((p) => !p.archived)
    const index = active.findIndex((p) => p.id === id)
    const target = index + direction
    if (index < 0 || target < 0 || target >= active.length) return
    const a = active[index]
    const b = active[target]
    await db.projects.update(a.id, { order: b.order })
    await db.projects.update(b.id, { order: a.order })
  })
}

export async function setProjectArchived(
  id: string,
  archived: boolean,
  db: TrackitoDB = defaultDb,
): Promise<void> {
  await db.transaction('rw', db.projects, async () => {
    const patch: Partial<Project> = { archived }
    // Obnovený projekt se zařadí na konec seznamu táhel.
    if (!archived) {
      const last = await db.projects.orderBy('order').last()
      patch.order = last ? last.order + 1 : 0
    }
    await db.projects.update(id, patch)
  })
}

/**
 * Smí se projekt smazat? Projekt se záznamy se jen archivuje.
 * Záznamy (Allocation) přibydou ve fázi 2, do té doby nemá žádný projekt záznamy.
 */
export async function projectHasRecords(_id: string, _db: TrackitoDB = defaultDb): Promise<boolean> {
  return false
}

export async function deleteProject(id: string, db: TrackitoDB = defaultDb): Promise<void> {
  if (await projectHasRecords(id, db)) {
    throw new Error('Projekt má záznamy, lze ho jen archivovat.')
  }
  await db.projects.delete(id)
}

// ---------- Pracoviště ----------

export async function listWorkplaces(db: TrackitoDB = defaultDb): Promise<Workplace[]> {
  return db.workplaces.toArray()
}

export async function addWorkplace(name: string, db: TrackitoDB = defaultDb): Promise<Workplace> {
  const workplace: Workplace = { id: newId(), name: name.trim(), archived: false }
  await db.workplaces.add(workplace)
  return workplace
}

export async function renameWorkplace(
  id: string,
  name: string,
  db: TrackitoDB = defaultDb,
): Promise<void> {
  await db.workplaces.update(id, { name: name.trim() })
}

export async function setWorkplaceArchived(
  id: string,
  archived: boolean,
  db: TrackitoDB = defaultDb,
): Promise<void> {
  await db.workplaces.update(id, { archived })
}
