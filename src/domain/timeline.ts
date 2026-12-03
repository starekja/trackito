import type { Settings } from './types'

/** Když práce začíná ve 12:00 nebo později (nebo skončí před 12:00), oběd se vloží po 4 h práce. */
export const LUNCH_AFTER_WORK_MINUTES = 240

export interface WorkSegment {
  kind: 'work'
  projectId: string
  /** Minuty od půlnoci. */
  from: number
  to: number
}

export interface LunchSegment {
  kind: 'lunch'
  from: number
  to: number
}

export type TimelineSegment = WorkSegment | LunchSegment

export interface Timeline {
  segments: TimelineSegment[]
  start: number
  end: number
  /** Čistá práce v minutách (bez oběda). */
  workMinutes: number
  hasLunch: boolean
}

export interface TimelineAllocation {
  projectId: string
  hours: number
  seq: number
}

type LunchSettings = Pick<Settings, 'lunchMinutes' | 'lunchThresholdHours' | 'lunchAt'>

/**
 * Časová osa dne. Časy od–do se neukládají, počítají se odsud.
 *
 * - Úseky projektů jdou za sebou od `start` v pořadí `seq`.
 * - Když je práce > `lunchThresholdHours`, vloží se oběd `lunchMinutes`:
 *   když osa protne `lunchAt`, úsek se v tom místě rozdělí; jinak (začátek ve 12:00
 *   a později, nebo konec před 12:00) se oběd vloží po 4 h práce.
 * - Hodiny na projektech jsou čistá práce, oběd konec dne jen posune.
 *
 * Vrací null, když není zadaný začátek.
 */
export function buildTimeline(
  start: number | null,
  allocations: TimelineAllocation[],
  settings: LunchSettings,
): Timeline | null {
  if (start === null) return null

  const work = allocations
    .filter((a) => a.hours > 0)
    .sort((a, b) => a.seq - b.seq)
    .map((a) => ({ projectId: a.projectId, minutes: Math.round(a.hours * 60) }))
  const workMinutes = work.reduce((sum, w) => sum + w.minutes, 0)

  const hasLunch = workMinutes > settings.lunchThresholdHours * 60
  // Po kolika minutách práce se vloží oběd.
  let lunchOffset = Infinity
  if (hasLunch) {
    const crossesLunchAt = start < settings.lunchAt && start + workMinutes > settings.lunchAt
    lunchOffset = crossesLunchAt ? settings.lunchAt - start : LUNCH_AFTER_WORK_MINUTES
  }

  const segments: TimelineSegment[] = []
  let clock = start
  let worked = 0
  let lunchDone = !hasLunch

  const insertLunch = () => {
    segments.push({ kind: 'lunch', from: clock, to: clock + settings.lunchMinutes })
    clock += settings.lunchMinutes
    lunchDone = true
  }

  for (const w of work) {
    let remaining = w.minutes
    while (remaining > 0) {
      if (!lunchDone && worked === lunchOffset) insertLunch()
      const untilLunch = lunchDone ? Infinity : lunchOffset - worked
      const chunk = Math.min(remaining, untilLunch)
      segments.push({ kind: 'work', projectId: w.projectId, from: clock, to: clock + chunk })
      clock += chunk
      worked += chunk
      remaining -= chunk
    }
  }

  return { segments, start, end: clock, workMinutes, hasLunch }
}

/** Výchozí rozsah osy 6:00–18:00. */
export const AXIS_DEFAULT_FROM = 6 * 60
export const AXIS_DEFAULT_TO = 18 * 60

/** Popisky osy jsou po 3 hodinách (6:00, 9:00, 12:00 …). */
export const AXIS_TICK_MINUTES = 180

/**
 * Rozsah časové osy. Výchozí 6:00–18:00. Když práce začne dřív nebo skončí
 * později, rozsah se zvětší na nejbližší popisek po 3 h (např. 5:30 → od 3:00).
 */
export function axisRange(timeline: Timeline | null): { from: number; to: number; ticks: number[] } {
  let from = AXIS_DEFAULT_FROM
  let to = AXIS_DEFAULT_TO
  if (timeline && timeline.workMinutes > 0) {
    from = Math.min(from, Math.floor(timeline.start / AXIS_TICK_MINUTES) * AXIS_TICK_MINUTES)
    to = Math.max(to, Math.ceil(timeline.end / AXIS_TICK_MINUTES) * AXIS_TICK_MINUTES)
  }
  const ticks: number[] = []
  for (let t = from; t <= to; t += AXIS_TICK_MINUTES) ticks.push(t)
  return { from, to, ticks }
}
