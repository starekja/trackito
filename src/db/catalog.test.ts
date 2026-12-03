import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { TrackitoDB } from './db'
import {
  addProject,
  addWorkplace,
  listProjects,
  listWorkplaces,
  moveProject,
  setProjectArchived,
  suggestColor,
} from './catalog'
import { PROJECT_COLORS } from '../lib/colors'

let db: TrackitoDB

beforeEach(async () => {
  db = new TrackitoDB('test-' + Math.random())
  await db.open()
})

afterEach(async () => {
  await db.delete()
})

describe('pracoviště', () => {
  it('nová databáze má výchozí pracoviště Homeoffice a Kancelář', async () => {
    const names = (await listWorkplaces(db)).map((w) => w.name)
    expect(names).toEqual(['Homeoffice', 'Kancelář'])
  })

  it('přidané pracoviště má oříznutý název a není archivované', async () => {
    const w = await addWorkplace('  Dílna ', db)
    expect(w).toMatchObject({ name: 'Dílna', archived: false })
  })
})

describe('projekty', () => {
  it('nový projekt jde na konec pořadí', async () => {
    await addProject({ name: 'A', color: PROJECT_COLORS[0] }, db)
    await addProject({ name: 'B', color: PROJECT_COLORS[1] }, db)
    const list = await listProjects(db)
    expect(list.map((p) => p.name)).toEqual(['A', 'B'])
    expect(list[1].order).toBeGreaterThan(list[0].order)
  })

  it('posun nahoru a dolů mění pořadí a přeskočí archivované', async () => {
    const a = await addProject({ name: 'A', color: PROJECT_COLORS[0] }, db)
    const b = await addProject({ name: 'B', color: PROJECT_COLORS[1] }, db)
    const c = await addProject({ name: 'C', color: PROJECT_COLORS[2] }, db)
    await setProjectArchived(b.id, true, db)

    await moveProject(c.id, -1, db)
    const active = (await listProjects(db)).filter((p) => !p.archived)
    expect(active.map((p) => p.name)).toEqual(['C', 'A'])

    // Krajní projekt se dál neposune.
    await moveProject(c.id, -1, db)
    await moveProject(a.id, 1, db)
    const again = (await listProjects(db)).filter((p) => !p.archived)
    expect(again.map((p) => p.name)).toEqual(['C', 'A'])
  })

  it('obnovený projekt se zařadí na konec', async () => {
    const a = await addProject({ name: 'A', color: PROJECT_COLORS[0] }, db)
    await addProject({ name: 'B', color: PROJECT_COLORS[1] }, db)
    await setProjectArchived(a.id, true, db)
    await setProjectArchived(a.id, false, db)
    expect((await listProjects(db)).map((p) => p.name)).toEqual(['B', 'A'])
  })

  it('navržená barva je ta nejméně použitá', async () => {
    const used = await Promise.all(
      PROJECT_COLORS.slice(0, 3).map((color, i) => addProject({ name: 'P' + i, color }, db)),
    )
    expect(suggestColor(used)).toBe(PROJECT_COLORS[3])
  })
})
