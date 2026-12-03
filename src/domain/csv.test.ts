import { describe, expect, it } from 'vitest'
import { buildCsv, csvField, formatCsvDate, type CsvContext, type CsvDay } from './csv'
import { DEFAULT_SETTINGS } from './types'

const ctx: CsvContext = {
  projectName: (id) => ({ A: 'Alfa', B: 'Beta' })[id] ?? id,
  workplaceName: (id) => ({ kancelar: 'Kancelář', homeoffice: 'Homeoffice' })[id] ?? id,
  settings: DEFAULT_SETTINGS,
}

/** Řádky bez BOM a koncového odřádkování. */
const lines = (csv: string) => csv.slice(1).split('\r\n').slice(0, -1)

describe('export CSV', () => {
  it('BOM, hlavička, středník a CRLF', () => {
    const csv = buildCsv([], ctx)
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(csv.endsWith('\r\n')).toBe(true)
    expect(lines(csv)).toEqual(['datum;typ;projekt;pracoviště;hodiny;od;do;poznámka'])
  })

  it('práce v pořadí osy, od–do z časové osy, desetinná čárka', () => {
    const day: CsvDay = {
      date: '2026-12-03',
      start: 480,
      workplaceId: 'kancelar',
      allocations: [
        { projectId: 'B', hours: 2.5, seq: 1 },
        { projectId: 'A', hours: 3, seq: 0, note: 'Návrh' },
      ],
      absences: [],
    }
    expect(lines(buildCsv([day], ctx)).slice(1)).toEqual([
      '3.12.2026;práce;Alfa;Kancelář;3;8:00;11:00;Návrh',
      '3.12.2026;práce;Beta;Kancelář;2,5;11:00;13:30;',
    ])
  })

  it('projekt rozdělený obědem je jeden řádek přes oběd', () => {
    const day: CsvDay = {
      date: '2026-12-03',
      start: 480,
      workplaceId: 'homeoffice',
      allocations: [
        { projectId: 'A', hours: 2, seq: 0 },
        { projectId: 'B', hours: 4.5, seq: 1 },
      ],
      absences: [],
    }
    // 8:00–10:00 Alfa, 10:00–12:00 Beta, oběd, 12:30–15:00 Beta.
    expect(lines(buildCsv([day], ctx))[2]).toBe('3.12.2026;práce;Beta;Homeoffice;4,5;10:00;15:00;')
  })

  it('nepřítomnosti bez projektu, pracoviště a časů; po práci', () => {
    const day: CsvDay = {
      date: '2026-11-13',
      start: 600,
      workplaceId: 'kancelar',
      allocations: [{ projectId: 'A', hours: 6, seq: 0 }],
      absences: [
        { type: 'comp_leave', hours: 0.5 },
        { type: 'doctor', hours: 1.5 },
      ],
    }
    expect(lines(buildCsv([day], ctx)).slice(1)).toEqual([
      '13.11.2026;práce;Alfa;Kancelář;6;10:00;16:00;',
      '13.11.2026;lékař;;;1,5;;;',
      '13.11.2026;náhradní volno;;;0,5;;;',
    ])
  })

  it('dny seřazené podle data, celodenní dovolená bez začátku', () => {
    const csv = buildCsv(
      [
        { date: '2026-12-02', start: null, workplaceId: 'kancelar', allocations: [], absences: [{ type: 'vacation', hours: 8 }] },
        { date: '2026-12-01', start: null, workplaceId: 'kancelar', allocations: [], absences: [{ type: 'sick', hours: 8 }] },
      ],
      ctx,
    )
    expect(lines(csv).slice(1)).toEqual(['1.12.2026;nemoc;;;8;;;', '2.12.2026;dovolená;;;8;;;'])
  })

  it('poznámka se středníkem, uvozovkami nebo novým řádkem jde do uvozovek', () => {
    expect(csvField('a; b')).toBe('"a; b"')
    expect(csvField('řekl "ok"')).toBe('"řekl ""ok"""')
    expect(csvField('řádek\ndalší')).toBe('"řádek\ndalší"')
    expect(csvField('obyčejná')).toBe('obyčejná')
  })

  it('datum bez úvodních nul', () => {
    expect(formatCsvDate('2026-01-05')).toBe('5.1.2026')
  })
})
