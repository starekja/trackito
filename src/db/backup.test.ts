import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { TrackitoDB } from './db'
import { backupFileName, backupToJson, createBackup, parseBackup, restoreBackup } from './backup'
import { addProject } from './catalog'
import { getDay, getDraft, getSettings, putDraft, saveDay, updateSettings } from './days'

let source: TrackitoDB
let target: TrackitoDB

beforeEach(async () => {
  source = new TrackitoDB('src-' + Math.random())
  target = new TrackitoDB('dst-' + Math.random())
  await Promise.all([source.open(), target.open()])
})

afterEach(async () => {
  await Promise.all([source.delete(), target.delete()])
})

async function fillSource() {
  const project = await addProject({ name: 'Haptika', color: '#3E5C76' }, source)
  await saveDay(
    {
      date: '2026-12-02',
      start: 480,
      workplaceId: 'kancelar',
      allocations: [{ projectId: project.id, hours: 7.5, seq: 0, note: 'Testy; "nové"' }],
      absences: [{ type: 'doctor', hours: 0.5 }],
    },
    source,
  )
  await putDraft(
    { date: '2026-12-03', start: 510, workplaceId: 'homeoffice', allocations: [{ projectId: project.id, hours: 2, seq: 0 }], absences: [] },
    source,
  )
  await updateSettings({ dailyNetHours: 7.5 }, source)
  return project
}

describe('záloha JSON', () => {
  it('záloha → JSON → obnova vrátí stejná data včetně dat (Date)', async () => {
    const project = await fillSource()
    const json = backupToJson(await createBackup(source))
    await restoreBackup(parseBackup(json), target)

    const day = await getDay('2026-12-02', target)
    expect(day?.day.savedAt).toBeInstanceOf(Date)
    expect(day?.allocations[0]).toMatchObject({ projectId: project.id, hours: 7.5, note: 'Testy; "nové"' })
    expect(day?.absences[0]).toMatchObject({ type: 'doctor', hours: 0.5 })
    expect((await getDraft('2026-12-03', target))?.updatedAt).toBeInstanceOf(Date)
    expect((await getSettings(target)).dailyNetHours).toBe(7.5)
    const restored = await target.projects.get(project.id)
    expect(restored?.createdAt).toBeInstanceOf(Date)
    expect(restored?.createdAt.getTime()).toBe(project.createdAt.getTime())
  })

  it('obnova nahradí všechna stávající data', async () => {
    await fillSource()
    await addProject({ name: 'Jen v cíli', color: '#111111' }, target)
    await saveDay({ date: '2026-11-30', start: 480, workplaceId: 'kancelar', allocations: [], absences: [{ type: 'sick', hours: 8 }] }, target)

    await restoreBackup(parseBackup(backupToJson(await createBackup(source))), target)

    expect((await target.projects.toArray()).map((p) => p.name)).toEqual(['Haptika'])
    expect(await getDay('2026-11-30', target)).toBeNull()
    expect(await target.workplaces.count()).toBe(2)
  })

  it('neplatný soubor odmítne s českou hláškou', () => {
    expect(() => parseBackup('nic')).toThrow('Soubor není platný JSON.')
    expect(() => parseBackup('{"app":"jina"}')).toThrow('Soubor není záloha Trackito.')
    expect(() => parseBackup('{"app":"trackito","version":99,"data":{}}')).toThrow('novější verze')
    expect(() => parseBackup('{"app":"trackito","version":1,"data":{"projects":[]}}')).toThrow('neúplná')
  })

  it('název souboru', () => {
    expect(backupFileName('2026-12-03')).toBe('trackito-zaloha-2026-12-03.json')
  })
})

describe('záloha – převody přesčasů', () => {
  it('přepsaný převod se zálohuje a obnoví; starší záloha bez něj projde', async () => {
    await source.overtimeCarry.put({ month: '2026-12', hours: 1.5 })
    const backup = parseBackup(backupToJson(await createBackup(source)))
    await restoreBackup(backup, target)
    expect(await target.overtimeCarry.get('2026-12')).toEqual({ month: '2026-12', hours: 1.5 })

    const old = JSON.parse(backupToJson(await createBackup(source)))
    old.version = 1
    delete old.data.overtimeCarry
    expect(parseBackup(JSON.stringify(old)).data.overtimeCarry).toEqual([])
  })
})
