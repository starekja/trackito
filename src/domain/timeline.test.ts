import { describe, expect, it } from 'vitest'
import { axisRange, buildTimeline, type TimelineSegment } from './timeline'
import { DEFAULT_SETTINGS } from './types'

const S = DEFAULT_SETTINGS
const h = (hh: number, mm = 0) => hh * 60 + mm

/** Zkrácený zápis úseků: 'P 8:00-10:00' nebo 'oběd 12:00-12:30'. */
function describeSegments(segments: TimelineSegment[]) {
  const t = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
  return segments.map((s) => `${s.kind === 'lunch' ? 'oběd' : s.projectId} ${t(s.from)}-${t(s.to)}`)
}

describe('buildTimeline', () => {
  it('bez začátku práce nevrací osu', () => {
    expect(buildTimeline(null, [{ projectId: 'A', hours: 2, seq: 0 }], S)).toBeNull()
  })

  it('mockup 01: od 8:00, Haptika 2 h, Ovladače 3,5 h, Režie 2 h → oběd rozdělí Ovladače, konec 16:00', () => {
    const tl = buildTimeline(
      h(8),
      [
        { projectId: 'ovladace', hours: 3.5, seq: 1 },
        { projectId: 'rezie', hours: 2, seq: 2 },
        { projectId: 'haptika', hours: 2, seq: 0 },
      ],
      S,
    )!
    expect(describeSegments(tl.segments)).toEqual([
      'haptika 8:00-10:00',
      'ovladace 10:00-12:00',
      'oběd 12:00-12:30',
      'ovladace 12:30-14:00',
      'rezie 14:00-16:00',
    ])
    expect(tl.end).toBe(h(16))
    expect(tl.workMinutes).toBe(7.5 * 60)
    expect(tl.hasLunch).toBe(true)
  })

  it('mockup 06: od 8:30, Ovladače 4 h, Inovace 2 h, Režie 1,5 h → konec 16:30', () => {
    const tl = buildTimeline(
      h(8, 30),
      [
        { projectId: 'ovladace', hours: 4, seq: 0 },
        { projectId: 'inovace', hours: 2, seq: 1 },
        { projectId: 'rezie', hours: 1.5, seq: 2 },
      ],
      S,
    )!
    expect(describeSegments(tl.segments)).toEqual([
      'ovladace 8:30-12:00',
      'oběd 12:00-12:30',
      'ovladace 12:30-13:00',
      'inovace 13:00-15:00',
      'rezie 15:00-16:30',
    ])
  })

  it('přesně 6 h práce: oběd se nevkládá', () => {
    const tl = buildTimeline(h(8), [{ projectId: 'A', hours: 6, seq: 0 }], S)!
    expect(tl.hasLunch).toBe(false)
    expect(describeSegments(tl.segments)).toEqual(['A 8:00-14:00'])
  })

  it('6,25 h práce: oběd se vloží', () => {
    const tl = buildTimeline(h(8), [{ projectId: 'A', hours: 6.25, seq: 0 }], S)!
    expect(describeSegments(tl.segments)).toEqual(['A 8:00-12:00', 'oběd 12:00-12:30', 'A 12:30-14:45'])
  })

  it('úsek končí přesně ve 12:00: oběd mezi úseky, žádný prázdný úsek', () => {
    const tl = buildTimeline(
      h(8),
      [
        { projectId: 'A', hours: 4, seq: 0 },
        { projectId: 'B', hours: 3, seq: 1 },
      ],
      S,
    )!
    expect(describeSegments(tl.segments)).toEqual(['A 8:00-12:00', 'oběd 12:00-12:30', 'B 12:30-15:30'])
  })

  it('začátek ve 12:00: oběd po 4 h práce', () => {
    const tl = buildTimeline(h(12), [{ projectId: 'A', hours: 7, seq: 0 }], S)!
    expect(describeSegments(tl.segments)).toEqual(['A 12:00-16:00', 'oběd 16:00-16:30', 'A 16:30-19:30'])
  })

  it('začátek po 12:00 (13:00): oběd po 4 h práce', () => {
    const tl = buildTimeline(h(13), [{ projectId: 'A', hours: 6.5, seq: 0 }], S)!
    expect(describeSegments(tl.segments)).toEqual(['A 13:00-17:00', 'oběd 17:00-17:30', 'A 17:30-20:00'])
  })

  it('práce > 6 h, ale osa skončí před 12:00: oběd po 4 h práce', () => {
    const tl = buildTimeline(h(5), [{ projectId: 'A', hours: 6.5, seq: 0 }], S)!
    expect(describeSegments(tl.segments)).toEqual(['A 5:00-9:00', 'oběd 9:00-9:30', 'A 9:30-12:00'])
  })

  it('projekty s 0 h se do osy nedostanou', () => {
    const tl = buildTimeline(
      h(8),
      [
        { projectId: 'A', hours: 0, seq: 0 },
        { projectId: 'B', hours: 1.5, seq: 1 },
      ],
      S,
    )!
    expect(describeSegments(tl.segments)).toEqual(['B 8:00-9:30'])
  })

  it('respektuje změněné nastavení oběda', () => {
    const tl = buildTimeline(h(8), [{ projectId: 'A', hours: 6, seq: 0 }], {
      lunchMinutes: 45,
      lunchThresholdHours: 5,
      lunchAt: h(11, 30),
    })!
    expect(describeSegments(tl.segments)).toEqual(['A 8:00-11:30', 'oběd 11:30-12:15', 'A 12:15-14:45'])
  })

  it('čtvrthodiny se nesčítají s chybou zaokrouhlení', () => {
    const tl = buildTimeline(
      h(8),
      Array.from({ length: 10 }, (_, i) => ({ projectId: 'P' + i, hours: 0.25, seq: i })),
      S,
    )!
    expect(tl.end).toBe(h(10, 30))
  })
})

describe('axisRange', () => {
  it('výchozí rozsah 6:00–18:00 s popisky po 3 h', () => {
    const def = { from: h(6), to: h(18), ticks: [h(6), h(9), h(12), h(15), h(18)] }
    expect(axisRange(null)).toEqual(def)
    const tl = buildTimeline(h(8), [{ projectId: 'A', hours: 7.5, seq: 0 }], S)
    expect(axisRange(tl)).toEqual(def)
  })

  it('rozšíří se při začátku před 6:00 i konci po 18:00 na popisek po 3 h', () => {
    const early = buildTimeline(h(5, 30), [{ projectId: 'A', hours: 2, seq: 0 }], S)
    expect(axisRange(early)).toMatchObject({ from: h(3), to: h(18) })
    const late = buildTimeline(h(12), [{ projectId: 'A', hours: 7, seq: 0 }], S)
    expect(axisRange(late)).toEqual({
      from: h(6),
      to: h(21),
      ticks: [h(6), h(9), h(12), h(15), h(18), h(21)],
    })
  })
})
