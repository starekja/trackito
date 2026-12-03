import { describe, expect, it } from 'vitest'
import { czechHolidays, easterSunday, holidayName, isWeekend, isWorkday } from './holidays'
import { toISODate } from './dates'
import { countWorkdays, dayFund, fundHours, monthFund, quarterFund } from './fund'

describe('Velikonoce', () => {
  it.each([
    [2024, '2024-03-31'],
    [2025, '2025-04-20'],
    [2026, '2026-04-05'],
    [2027, '2027-03-28'],
    [2038, '2038-04-25'],
  ])('Velikonoční neděle %i je %s', (year, expected) => {
    expect(toISODate(easterSunday(year))).toBe(expected)
  })
})

describe('české svátky', () => {
  it('rok 2026 má 13 svátků včetně Velkého pátku a Velikonočního pondělí', () => {
    const h = czechHolidays(2026)
    expect(h.size).toBe(13)
    expect(h.get('2026-04-03')).toBe('Velký pátek')
    expect(h.get('2026-04-06')).toBe('Velikonoční pondělí')
  })

  it('pevné svátky', () => {
    for (const d of ['01-01', '05-01', '05-08', '07-05', '07-06', '09-28', '10-28', '11-17', '12-24', '12-25', '12-26']) {
      expect(holidayName(`2026-${d}`)).not.toBeNull()
    }
    expect(holidayName('2026-11-16')).toBeNull()
  })

  it('pracovní den, víkend a svátek', () => {
    expect(isWorkday('2026-12-03')).toBe(true) // čtvrtek
    expect(isWeekend('2026-12-05')).toBe(true) // sobota
    expect(isWorkday('2026-12-05')).toBe(false)
    expect(isWorkday('2026-11-17')).toBe(false) // úterý, svátek
  })
})

describe('fond hodin', () => {
  it('listopad 2026 = 20 pracovních dnů = 160 h (jako v mockupu Analyzuj)', () => {
    expect(countWorkdays('2026-11-01', '2026-11-30')).toBe(20)
    expect(monthFund(2026, 11)).toBe(160)
  })

  it('prosinec 2026: 23 dnů Po–Pá, 24. a 25. 12. ve všední den → 168 h', () => {
    expect(monthFund(2026, 12)).toBe(168)
  })

  it('duben 2026 bez Velkého pátku a Velikonočního pondělí → 20 dnů', () => {
    expect(monthFund(2026, 4)).toBe(160)
  })

  it('fond Q4 2026 = říjen + listopad + prosinec', () => {
    expect(quarterFund('2026-11-15')).toBe(monthFund(2026, 10) + monthFund(2026, 11) + monthFund(2026, 12))
    expect(monthFund(2026, 10)).toBe(168) // 22 dnů Po–Pá, 28. 10. ve středu
  })

  it('fond respektuje změněný úvazek', () => {
    expect(fundHours('2026-11-30', '2026-12-04', 7.5)).toBe(5 * 7.5)
  })

  it('denní fond: pracovní den 8 h, víkend a svátek 0 h', () => {
    expect(dayFund('2026-12-03')).toBe(8)
    expect(dayFund('2026-12-06')).toBe(0)
    expect(dayFund('2026-12-24')).toBe(0)
  })
})
