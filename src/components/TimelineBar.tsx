import { axisRange, type Timeline } from '../domain/timeline'
import { formatTime } from '../domain/format'

interface Props {
  timeline: Timeline | null
  colorOf: (projectId: string) => string
}

/** Časová osa dne: úseky projektů v jejich barvě, oběd šrafovaně, popisky po 3 h. */
export function TimelineBar({ timeline, colorOf }: Props) {
  const { from, to, ticks } = axisRange(timeline)
  const span = to - from
  const pct = (m: number) => ((m - from) / span) * 100

  return (
    <div className="timeline">
      <div className="timeline__bar" aria-hidden>
        {timeline?.segments.map((s, i) => (
          <div
            key={i}
            className={'timeline__segment' + (s.kind === 'lunch' ? ' timeline__segment--lunch' : '')}
            style={{
              left: `${pct(s.from)}%`,
              width: `${pct(s.to) - pct(s.from)}%`,
              ...(s.kind === 'work' ? { background: colorOf(s.projectId) } : {}),
            }}
          />
        ))}
      </div>
      <div className="timeline__labels">
        {ticks.map((t) => (
          <span key={t}>{formatTime(t % (24 * 60))}</span>
        ))}
      </div>
    </div>
  )
}
