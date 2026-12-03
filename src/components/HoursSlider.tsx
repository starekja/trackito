import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { HOURS_STEP, MAX_HOURS, snapHours } from '../domain/daySummary'
import { formatHours } from '../domain/format'

interface Props {
  value: number
  color: string
  label: string
  onChange: (hours: number) => void
  /** Táhlo je zamčené (např. chybí začátek práce). Dotyk zavolá onBlocked. */
  blocked?: boolean
  /** Horní mez táhla (výchozí 10 h). */
  max?: number
  onBlocked?: () => void
}

const THUMB = 28
/** Od kolika px vodorovného pohybu jde o tažení (ne o ťuknutí nebo scroll). */
const DRAG_THRESHOLD = 4

/**
 * Táhlo hodin 0–10 h po 0,25 h. Dráha 8 px, výplň v barvě projektu,
 * bílý jezdec 28 px s černým obrysem, dotyková plocha 32 px.
 * Svislý pohyb prstem stránku posouvá a hodnotu nemění.
 */
export function HoursSlider({ value, color, label, onChange, blocked, onBlocked, max = MAX_HOURS }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef<{ startX: number; startValue: number; moved: boolean } | null>(null)

  const ratio = value / max

  function valueAt(clientX: number) {
    const rect = ref.current!.getBoundingClientRect()
    const r = (clientX - rect.left - THUMB / 2) / (rect.width - THUMB)
    return snapHours(r * max, max)
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (blocked) {
      e.preventDefault()
      onBlocked?.()
      return
    }
    drag.current = { startX: e.clientX, startValue: value, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d) return
    if (!d.moved && Math.abs(e.clientX - d.startX) < DRAG_THRESHOLD) return
    d.moved = true
    onChange(valueAt(e.clientX))
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    drag.current = null
    if (d && !d.moved) onChange(valueAt(e.clientX)) // ťuknutí do dráhy
  }

  function onPointerCancel() {
    // Prohlížeč převzal gesto (svislý scroll): vrátit původní hodnotu.
    const d = drag.current
    drag.current = null
    if (d?.moved) onChange(d.startValue)
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const map: Record<string, number> = {
      ArrowRight: value + HOURS_STEP,
      ArrowUp: value + HOURS_STEP,
      ArrowLeft: value - HOURS_STEP,
      ArrowDown: value - HOURS_STEP,
      PageUp: value + 1,
      PageDown: value - 1,
      Home: 0,
      End: max,
    }
    if (!(e.key in map)) return
    e.preventDefault()
    if (blocked) onBlocked?.()
    else onChange(snapHours(map[e.key], max))
  }

  return (
    <div
      ref={ref}
      className="slider"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={`${formatHours(value)} h`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onKeyDown={onKeyDown}
    >
      <div className="slider__track" />
      <div
        className="slider__fill"
        style={{ background: color, width: `calc((100% - ${THUMB}px) * ${ratio} + ${THUMB / 2}px)` }}
      />
      <div className="slider__thumb" style={{ left: `calc((100% - ${THUMB}px) * ${ratio})` }} />
    </div>
  )
}
