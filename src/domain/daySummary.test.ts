import { describe, expect, it } from 'vitest'
import { dayBalance, dayTotals, isValidHours, snapHours } from './daySummary'
import { formatHours, formatTime, parseTime } from './format'

describe('formátování', () => {
  it('hodiny s desetinnou čárkou', () => {
    expect(formatHours(7.5)).toBe('7,5')
    expect(formatHours(8)).toBe('8')
    expect(formatHours(0.25)).toBe('0,25')
    expect(formatHours(156.5)).toBe('156,5')
    expect(formatHours(1234)).toBe('1234')
    expect(formatHours(-3.5)).toBe('-3,5')
  })

  it('čas z minut a zpět', () => {
    expect(formatTime(480)).toBe('8:00')
    expect(formatTime(990)).toBe('16:30')
    expect(parseTime('08:30')).toBe(510)
    expect(parseTime('7:05')).toBe(425)
    expect(parseTime('25:00')).toBeNull()
    expect(parseTime('abc')).toBeNull()
  })
})

describe('hodiny táhla', () => {
  it('zarovná na čtvrthodiny a omezí na 0–10 h', () => {
    expect(snapHours(3.4)).toBe(3.5)
    expect(snapHours(3.1)).toBe(3)
    expect(snapHours(-1)).toBe(0)
    expect(snapHours(12)).toBe(10)
  })

  it('platné hodiny uloženého záznamu', () => {
    expect(isValidHours(0)).toBe(false)
    expect(isValidHours(0.25)).toBe(true)
    expect(isValidHours(10)).toBe(true)
    expect(isValidHours(10.25)).toBe(false)
    expect(isValidHours(1.1)).toBe(false)
  })
})

describe('součty dne', () => {
  it('nepřítomnosti se počítají do krytí dne, náhradní volno ne do salda', () => {
    const t = dayTotals(
      [{ hours: 4 }, { hours: 2 }],
      [
        { type: 'doctor', hours: 1 },
        { type: 'comp_leave', hours: 1 },
      ],
    )
    expect(t).toEqual({ work: 6, absence: 2, covered: 8, credited: 7 })
  })

  it('celý den náhradního volna den kryje, ale saldo nezvyšuje', () => {
    const t = dayTotals([], [{ type: 'comp_leave', hours: 8 }])
    expect(t.covered).toBe(8)
    expect(t.credited).toBe(0)
  })
})

describe('stav dne vůči fondu', () => {
  it('pracovní den', () => {
    expect(dayBalance('2026-12-03', 0)).toEqual({ kind: 'empty' })
    expect(dayBalance('2026-12-03', 7.5)).toEqual({ kind: 'remaining', hours: 0.5 })
    expect(dayBalance('2026-12-03', 8)).toEqual({ kind: 'done' })
    expect(dayBalance('2026-12-03', 8.5)).toEqual({ kind: 'overtime', hours: 0.5 })
  })

  it('víkend a svátek: všechno je přesčas', () => {
    expect(dayBalance('2026-12-05', 3)).toEqual({ kind: 'overtime', hours: 3 })
    expect(dayBalance('2026-11-17', 2)).toEqual({ kind: 'overtime', hours: 2 })
  })
})
