import { describe, expect, it } from 'vitest'
import { eachISODate, monthRange } from './dates'
import { isWorkday } from './holidays'
import {
  absenceSummaryText,
  pluralDays,
  quarterBalance,
  summarizeMonth,
  type DayRecord,
} from './monthSummary'

const work = (date: string, hours: number, projectId = 'A', workplaceId = 'kancelar'): DayRecord => ({
  date,
  workplaceId,
  allocations: [{ projectId, hours, seq: 0 }],
  absences: [],
})

describe('měsíční souhrn', () => {
  it('součty, fond, projekty a pracoviště', () => {
    const records: DayRecord[] = [
      {
        date: '2026-11-02',
        workplaceId: 'homeoffice',
        allocations: [
          { projectId: 'B', hours: 3, seq: 1 },
          { projectId: 'A', hours: 5, seq: 0 },
        ],
        absences: [],
      },
      work('2026-11-03', 8.5, 'A', 'kancelar'),
      { date: '2026-11-13', workplaceId: 'kancelar', allocations: [], absences: [{ type: 'vacation', hours: 8 }] },
      work('2026-10-30', 8), // jiný měsíc
    ]
    const s = summarizeMonth(records, monthRange(2026, 11))
    expect(s.total).toBe(24.5)
    expect(s.fund).toBe(160)
    expect(s.byProject).toEqual([
      { projectId: 'A', hours: 13.5 },
      { projectId: 'B', hours: 3 },
    ])
    // Nepřítomnosti se do pracovišť nepočítají.
    expect(s.byWorkplace).toEqual([
      { workplaceId: 'kancelar', hours: 8.5 },
      { workplaceId: 'homeoffice', hours: 8 },
    ])
    expect(s.days.get('2026-11-02')).toEqual({
      hours: 8,
      projectIds: ['A', 'B'],
      absenceTypes: [],
      hasWork: true,
    })
    expect(s.days.get('2026-11-13')).toMatchObject({ hours: 8, absenceTypes: ['vacation'], hasWork: false })
    expect(s.absences.total).toBe(8)
  })

  it('popisek nepřítomností: celé dny vs. hodiny', () => {
    expect(
      absenceSummaryText({ total: 8, byType: [{ type: 'vacation', hours: 8 }] }),
    ).toBe('Dovolená 1 den')
    expect(
      absenceSummaryText({
        total: 26,
        byType: [
          { type: 'vacation', hours: 24 },
          { type: 'doctor', hours: 2 },
        ],
      }),
    ).toBe('Dovolená 3 dny, Lékař 2 h')
    expect(pluralDays(5)).toBe('5 dní')
  })
})

describe('přesčasy za čtvrtletí', () => {
  /** Každý pracovní den Q4 2026 po 8 h. */
  const fullQuarter = (): DayRecord[] =>
    eachISODate('2026-10-01', '2026-12-31').filter(isWorkday).map((d) => work(d, 8))

  it('splněný fond = saldo 0', () => {
    const q = quarterBalance(fullQuarter(), '2026-12-03')
    expect(q.quarter).toBe(4)
    expect(q.fund).toBe(496)
    expect(q.balance).toBe(0)
  })

  it('hodiny navíc a práce o víkendu zvyšují saldo', () => {
    const records = fullQuarter()
    records[0] = work(records[0].date, 9.5)
    records.push(work('2026-11-07', 3)) // sobota
    expect(quarterBalance(records, '2026-11-15').balance).toBe(4.5)
  })

  it('dovolená, lékař a nemoc se započítají jako odpracované', () => {
    const records = fullQuarter()
    records[0] = { ...records[0], allocations: [], absences: [{ type: 'vacation', hours: 8 }] }
    records[1] = {
      ...records[1],
      allocations: [{ projectId: 'A', hours: 6, seq: 0 }],
      absences: [{ type: 'doctor', hours: 2 }],
    }
    expect(quarterBalance(records, '2026-12-03').balance).toBe(0)
  })

  it('náhradní volno saldo snižuje', () => {
    const records = fullQuarter()
    records[0] = { ...records[0], allocations: [], absences: [{ type: 'comp_leave', hours: 8 }] }
    expect(quarterBalance(records, '2026-12-03').balance).toBe(-8)
  })

  it('každé čtvrtletí se počítá samostatně (saldo se na konci nuluje)', () => {
    const records = [...fullQuarter(), work('2026-09-30', 12)]
    expect(quarterBalance(records, '2026-12-03').balance).toBe(0)
    const q1 = quarterBalance(records, '2027-01-04')
    expect(q1.quarter).toBe(1)
    expect(q1.credited).toBe(0)
  })
})
