import { describe, expect, it } from 'vitest'
import { formatWorkTime, parseWorkTime, WORK_TIME_FIELDS, workTimeInput } from './workTime'

const def = (field: string) => WORK_TIME_FIELDS.find((d) => d.field === field)!

describe('pracovní doba v Nastav', () => {
  it('zobrazení hodnot', () => {
    expect(formatWorkTime(def('dailyNetHours'), 7.5)).toBe('7,5 h')
    expect(formatWorkTime(def('lunchMinutes'), 30)).toBe('30 min')
    expect(formatWorkTime(def('lunchAt'), 720)).toBe('12:00')
    expect(workTimeInput(def('lunchAt'), 690)).toBe('11:30')
    expect(workTimeInput(def('lunchThresholdHours'), 6)).toBe('6')
  })

  it('hodiny s čárkou i tečkou, po 0,25 h, v rozsahu', () => {
    expect(parseWorkTime(def('dailyNetHours'), '7,5')).toEqual({ value: 7.5 })
    expect(parseWorkTime(def('dailyNetHours'), ' 7.75 ')).toEqual({ value: 7.75 })
    expect(parseWorkTime(def('dailyNetHours'), '7,3')).toEqual({ error: 'Hodiny zadávej po 0,25 h.' })
    expect(parseWorkTime(def('dailyNetHours'), '13')).toEqual({ error: 'Mimo rozsah (1 h až 12 h).' })
    expect(parseWorkTime(def('dailyNetHours'), '')).toHaveProperty('error')
    expect(parseWorkTime(def('lunchThresholdHours'), '0')).toEqual({ value: 0 })
  })

  it('minuty celé, čas oběda', () => {
    expect(parseWorkTime(def('lunchMinutes'), '45')).toEqual({ value: 45 })
    expect(parseWorkTime(def('lunchMinutes'), '7,5')).toEqual({ error: 'Zadej celé minuty.' })
    expect(parseWorkTime(def('lunchAt'), '11:30')).toEqual({ value: 690 })
    expect(parseWorkTime(def('lunchAt'), '25:00')).toHaveProperty('error')
  })
})
