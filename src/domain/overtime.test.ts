import { describe, expect, it } from 'vitest'
import { eachISODate } from './dates'
import { isWorkday } from './holidays'
import type { DayRecord } from './monthSummary'
import { monthBalance, monthOvertime, workplaceDays } from './overtime'

const work = (date: string, hours = 8, workplaceId = 'kancelar'): DayRecord => ({
  date,
  workplaceId,
  allocations: [{ projectId: 'A', hours, seq: 0 }],
  absences: [],
})

/** Každý pracovní den v rozsahu po `hours` h. */
const fill = (from: string, to: string, hours = 8) => eachISODate(from, to).filter(isWorkday).map((d) => work(d, hours))

const TODAY = '2026-12-04' // pátek; 1.–3. 12. jsou pracovní dny

describe('saldo měsíce', () => {
  it('ukončený měsíc proti celému fondu', () => {
    expect(monthBalance(fill('2026-11-01', '2026-11-30'), 2026, 11, TODAY).balance).toBe(0)
    expect(monthBalance(fill('2026-11-01', '2026-11-15'), 2026, 11, TODAY).balance).toBe(-80) // chybí 10 dnů
  })

  it('běžící měsíc jen do dneška, dnešek až po uložení', () => {
    const records = fill('2026-12-01', '2026-12-03', 8.5)
    expect(monthBalance(records, 2026, 12, TODAY)).toEqual({ balance: 1.5, running: true })
    expect(monthBalance([...records, work(TODAY, 8)], 2026, 12, TODAY).balance).toBe(1.5)
    expect(monthBalance([...records, work(TODAY, 6)], 2026, 12, TODAY).balance).toBe(-0.5)
  })

  it('dny po dnešku (dovolená dopředu) se zatím nepočítají', () => {
    const vacation: DayRecord = { date: '2026-12-21', workplaceId: '', allocations: [], absences: [{ type: 'vacation', hours: 8 }] }
    expect(monthBalance([...fill('2026-12-01', '2026-12-03'), vacation], 2026, 12, TODAY).balance).toBe(0)
  })

  it('budoucí měsíc je 0', () => {
    expect(monthBalance([], 2027, 2, TODAY)).toEqual({ balance: 0, running: false })
  })

  it('náhradní volno saldo snižuje', () => {
    const records = fill('2026-11-01', '2026-11-30')
    records[0] = { ...records[0], allocations: [], absences: [{ type: 'comp_leave', hours: 8 }] }
    expect(monthBalance(records, 2026, 11, TODAY).balance).toBe(-8)
  })
})

describe('přesčasy měsíce s převodem', () => {
  const quarter = () => {
    const records = [...fill('2026-10-01', '2026-11-30'), ...fill('2026-12-01', '2026-12-03', 8.5)]
    const i = records.findIndex((r) => r.date === '2026-10-01')
    records[i] = work('2026-10-01', 9) // říjen +1
    return records
  }

  it('převod se sčítá přes měsíce čtvrtletí', () => {
    const dec = monthOvertime(quarter(), 2026, 12, TODAY)
    expect(dec).toMatchObject({
      quarter: 4,
      isFirstInQuarter: false,
      isLastInQuarter: true,
      quarterEnd: '2026-12-31',
      carry: 1,
      carryComputed: 1,
      carryOverridden: false,
      month: 1.5,
      running: true,
      total: 2.5,
    })
    expect(monthOvertime(quarter(), 2026, 11, TODAY)).toMatchObject({ carry: 1, month: 0, total: 1, isLastInQuarter: false })
  })

  it('první měsíc čtvrtletí začíná od nuly', () => {
    const oct = monthOvertime(quarter(), 2026, 10, TODAY)
    expect(oct).toMatchObject({ isFirstInQuarter: true, carry: 0, month: 1, total: 1 })
    expect(monthOvertime([...quarter(), work('2026-12-31', 12)], 2027, 1, '2027-01-04')).toMatchObject({ carry: 0 })
  })

  it('přepsaný převod nahradí vypočtený a další měsíce na něj navazují', () => {
    const dec = monthOvertime(quarter(), 2026, 12, TODAY, 8, new Map([['2026-12', 1.5]]))
    expect(dec).toMatchObject({ carry: 1.5, carryComputed: 1, carryOverridden: true, total: 3 })

    const fromNov = monthOvertime(quarter(), 2026, 12, TODAY, 8, new Map([['2026-11', 5]]))
    expect(fromNov).toMatchObject({ carry: 5, carryComputed: 5, carryOverridden: false, total: 6.5 })
  })
})

describe('dny po pracovištích', () => {
  it('počítá jen uložené dny s prací v rozsahu', () => {
    const records: DayRecord[] = [
      work('2026-11-02', 8, 'homeoffice'),
      work('2026-11-03', 2, 'homeoffice'),
      work('2026-11-04', 8, 'kancelar'),
      { date: '2026-11-05', workplaceId: '', allocations: [], absences: [{ type: 'vacation', hours: 8 }] },
      { date: '2026-11-06', workplaceId: 'kancelar', allocations: [], absences: [{ type: 'sick', hours: 8 }] },
      work('2026-12-01', 8, 'kancelar'),
    ]
    expect(Object.fromEntries(workplaceDays(records, '2026-11-01', '2026-11-30'))).toEqual({ homeoffice: 2, kancelar: 1 })
    expect(Object.fromEntries(workplaceDays(records, '2026-01-01', '2026-12-31'))).toEqual({ homeoffice: 2, kancelar: 2 })
  })
})

describe('zadání převodu', () => {
  it('znaménko, čárka i tečka, krok 0,25 h', async () => {
    const { parseSignedHours, formatSigned } = await import('./overtime')
    expect(parseSignedHours('1,5')).toEqual({ value: 1.5 })
    expect(parseSignedHours('+1.5')).toEqual({ value: 1.5 })
    expect(parseSignedHours('−2')).toEqual({ value: -2 })
    expect(parseSignedHours('-0')).toEqual({ value: 0 })
    expect(parseSignedHours('1,3')).toEqual({ error: 'Hodiny zadávej po 0,25 h.' })
    expect(parseSignedHours('abc')).toHaveProperty('error')
    expect(formatSigned(1.5)).toBe('+1,5')
    expect(formatSigned(-2)).toBe('-2')
    expect(formatSigned(0)).toBe('0')
  })
})

describe('příklad: z listopadu +1,5 h, v prosinci 9 h', () => {
  it('k dispozici = převod + prosinec do dneška; dnešek se započte až po uložení', () => {
    const records = [work('2026-12-01', 9)]
    const carry = new Map([['2026-12', 1.5]])
    // 2. 12. ráno: 1. 12. odpracováno 9 h → k dispozici +2,5 h.
    expect(monthOvertime(records, 2026, 12, '2026-12-02', 8, carry)).toMatchObject({ carry: 1.5, month: 1, total: 2.5 })
    // Po uložení 2. 12. se 7 h zůstane +1,5 h.
    expect(monthOvertime([...records, work('2026-12-02', 7)], 2026, 12, '2026-12-02', 8, carry).total).toBe(1.5)
  })
})
