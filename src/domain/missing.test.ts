import { describe, expect, it } from 'vitest'
import {
  dayAbbr,
  defaultFillDate,
  isMissing,
  missingDays,
  nextMissingWithin14Days,
  previousWorkday,
  saveDayLabel,
  shortDayLabel,
  weekOf,
} from './missing'

const TODAY = '2026-12-03' // čtvrtek
const set = (...d: string[]) => new Set(d)

describe('chybějící dny', () => {
  it('chybí jen pracovní den v minulosti bez uloženého záznamu', () => {
    const saved = set('2026-11-30')
    expect(isMissing('2026-12-02', TODAY, saved, null)).toBe(true)
    expect(isMissing('2026-11-30', TODAY, saved, null)).toBe(false) // uložený
    expect(isMissing('2026-12-03', TODAY, saved, null)).toBe(false) // dnes
    expect(isMissing('2026-12-04', TODAY, saved, null)).toBe(false) // budoucnost
    expect(isMissing('2026-11-29', TODAY, saved, null)).toBe(false) // neděle
    expect(isMissing('2026-11-17', TODAY, saved, null)).toBe(false) // svátek
  })

  it('dny před začátkem evidence nechybí', () => {
    expect(isMissing('2026-11-25', TODAY, set(), '2026-11-30')).toBe(false)
    expect(isMissing('2026-12-01', TODAY, set(), '2026-11-30')).toBe(true)
  })

  it('seznam chybějících dnů od nejnovějšího', () => {
    expect(missingDays('2026-11-26', TODAY, set('2026-12-01'), null)).toEqual([
      '2026-12-02',
      '2026-11-30',
      '2026-11-27',
      '2026-11-26',
    ])
  })
})

describe('výchozí den v Doplnit den', () => {
  it('mockup 05: Po a Út uložené → středa 2. 12.', () => {
    expect(defaultFillDate(TODAY, set('2026-11-30', '2026-12-01'), '2026-11-02')).toBe('2026-12-02')
  })

  it('hledá i starší chybějící den, bez omezení na počet dnů', () => {
    const saved = set('2026-11-30', '2026-12-01', '2026-12-02')
    expect(defaultFillDate(TODAY, saved, '2026-10-01')).toBe('2026-11-27')
  })

  it('když nic nechybí, je to včerejší pracovní den', () => {
    expect(defaultFillDate(TODAY, set(), TODAY)).toBe('2026-12-02')
    expect(defaultFillDate('2026-11-30', set(), '2026-11-30')).toBe('2026-11-27') // pondělí → pátek
  })

  it('předchozí pracovní den přeskočí víkend i svátek', () => {
    expect(previousWorkday('2026-11-18')).toBe('2026-11-16') // 17. 11. svátek
  })
})

describe('Doplnit další', () => {
  it('po uložení středy nabídne další chybějící den za 14 dní', () => {
    const saved = set('2026-12-01', '2026-12-02')
    expect(nextMissingWithin14Days(TODAY, saved, null, '2026-12-02')).toBe('2026-11-30')
  })

  it('starší než 14 dní nenabízí', () => {
    const saved = new Set(missingDays('2026-11-19', TODAY, set(), null))
    expect(nextMissingWithin14Days(TODAY, saved, null, '2026-12-02')).toBeNull()
  })
})

describe('popisky', () => {
  it('týden Po–Ne', () => {
    expect(weekOf(TODAY)).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ])
  })

  it('zkratky dnů a texty tlačítka', () => {
    expect(weekOf(TODAY).map(dayAbbr)).toEqual(['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'])
    expect(saveDayLabel('2026-12-02')).toBe('Uložit středu 2. 12.')
    expect(saveDayLabel('2026-11-30')).toBe('Uložit pondělí 30. 11.')
    expect(saveDayLabel('2026-12-06')).toBe('Uložit neděli 6. 12.')
    expect(shortDayLabel('2026-11-30')).toBe('Po 30. 11.')
  })
})
