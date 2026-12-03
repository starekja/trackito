import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { format } from 'date-fns'
import { cs } from 'date-fns/locale'
import { Share } from 'lucide-react'
import { BottomSheet } from '../../components/BottomSheet'
import { useToast } from '../../components/Toast'
import { listProjects, listWorkplaces } from '../../db/catalog'
import { getDaysInRange, getSettings, type StoredDay } from '../../db/days'
import { buildCsv, csvFileName, type CsvDay } from '../../domain/csv'
import { fromISODate, monthRange, quarterOf, quarterRange } from '../../domain/dates'
import { dayTotals } from '../../domain/daySummary'
import { formatHours } from '../../domain/format'
import { pluralDays } from '../../domain/monthSummary'
import { DEFAULT_SETTINGS, type ISODate } from '../../domain/types'
import { shareOrDownload } from '../../lib/shareFile'

type Mode = 'month' | 'quarter' | 'custom'

const MODES: { mode: Mode; label: string }[] = [
  { mode: 'month', label: 'Měsíc' },
  { mode: 'quarter', label: 'Čtvrtletí' },
  { mode: 'custom', label: 'Vlastní' },
]

interface Props {
  /** Měsíc otevřený v Analyzuj, předvybrané období. */
  month: { year: number; month: number }
  onClose: () => void
}

function toCsvDay({ day, allocations, absences }: StoredDay): CsvDay {
  return { date: day.date, start: day.start, workplaceId: day.workplaceId, allocations, absences }
}

/** „1. 11. – 30. 11. 2026“ */
function rangeText(from: ISODate, to: ISODate): string {
  const f = fromISODate(from)
  const t = fromISODate(to)
  const sameYear = f.getFullYear() === t.getFullYear()
  const left = `${f.getDate()}. ${f.getMonth() + 1}.${sameYear ? '' : ' ' + f.getFullYear()}`
  return `${left} – ${t.getDate()}. ${t.getMonth() + 1}. ${t.getFullYear()}`
}

/** Export CSV: výběr období → Sdílet (Web Share API), záložně stažení. */
export function ExportSheet({ month, onClose }: Props) {
  const showToast = useToast()
  const monthR = monthRange(month.year, month.month)
  const quarterR = quarterRange(monthR.from)
  const [mode, setMode] = useState<Mode>('month')
  const [custom, setCustom] = useState(monthR)

  const range = mode === 'month' ? monthR : mode === 'quarter' ? quarterR : custom
  const invalid = !range.from || !range.to || range.from > range.to

  // Data se načtou dopředu, aby sdílení proběhlo hned po ťuknutí.
  const days = useLiveQuery(
    () => (invalid ? Promise.resolve([]) : getDaysInRange(range.from, range.to)),
    [range.from, range.to, invalid],
  )
  const projects = useLiveQuery(() => listProjects(), [])
  const workplaces = useLiveQuery(() => listWorkplaces(), [])
  const settings = useLiveQuery(() => getSettings(), []) ?? DEFAULT_SETTINGS

  const title =
    mode === 'month'
      ? format(fromISODate(monthR.from), 'LLLL yyyy', { locale: cs }).replace(/^./, (c) => c.toUpperCase())
      : mode === 'quarter'
        ? `Q${quarterOf(monthR.from)} ${month.year}`
        : 'Vlastní rozsah'
  const fileKey =
    mode === 'month'
      ? monthR.from.slice(0, 7)
      : mode === 'quarter'
        ? `${month.year}-Q${quarterOf(monthR.from)}`
        : `${range.from}_${range.to}`

  const total = (days ?? []).reduce((s, d) => s + dayTotals(d.allocations, d.absences).covered, 0)
  const ready = !!days && !!projects && !!workplaces && !invalid
  const empty = ready && days.length === 0

  const handleShare = async () => {
    if (!ready || empty) return
    const csv = buildCsv(days.map(toCsvDay), {
      projectName: (id) => projects.find((p) => p.id === id)?.name ?? 'Smazaný projekt',
      workplaceName: (id) => workplaces.find((w) => w.id === id)?.name ?? id,
      settings,
    })
    const file = new File([csv], csvFileName(fileKey), { type: 'text/csv' })
    const result = await shareOrDownload(file, `Trackito – ${title}`)
    if (result === 'cancelled') return
    onClose()
    if (result === 'downloaded') showToast('CSV staženo')
  }

  return (
    <BottomSheet title="Export CSV" onClose={onClose}>
      <div className="export__modes" role="group" aria-label="Období">
        {MODES.map(({ mode: m, label }) => (
          <button
            key={m}
            className={'pill' + (m === mode ? ' pill--selected' : '')}
            aria-pressed={m === mode}
            onClick={() => setMode(m)}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'custom' && (
        <div className="export__custom">
          {(['from', 'to'] as const).map((key) => (
            <label className="time-field" key={key}>
              <span className="time-field__label">{key === 'from' ? 'Od' : 'Do'}</span>
              <input
                type="date"
                className="time-field__input export__date"
                value={custom[key]}
                onChange={(e) => setCustom((c) => ({ ...c, [key]: e.target.value }))}
              />
            </label>
          ))}
        </div>
      )}

      <div className="export__summary">
        <span className="export__title">{title}</span>
        {invalid ? (
          <span className="error-text">Datum Od musí být před datem Do.</span>
        ) : (
          <span className="muted">
            {rangeText(range.from, range.to)}
            {ready && !empty && ` · ${pluralDays(days.length)} · ${formatHours(total)} h`}
          </span>
        )}
        {empty && <span className="muted">V tomto období nejsou uložené dny.</span>}
      </div>

      <button className="primary-button export__share" disabled={!ready || empty} onClick={handleShare}>
        <Share size={20} strokeWidth={1.5} aria-hidden />
        Sdílet CSV
      </button>
    </BottomSheet>
  )
}
