import { useState } from 'react'
import { Clock } from 'lucide-react'
import { BottomSheet } from '../components/BottomSheet'
import { formatTime, parseTime } from '../domain/format'

const QUICK_TIMES = [420, 450, 480, 510, 540, 570] // 7:00–9:30 po půlhodinách

interface Props {
  /** Předvybraný čas: aktuální začátek, jinak Settings.lastStart. */
  initial: number
  onConfirm: (start: number) => void
  onClose: () => void
}

/** Panel „Kdy jsi začal pracovat?“ (mockup 03). */
export function StartSheet({ initial, onConfirm, onClose }: Props) {
  const [value, setValue] = useState(initial)
  const hhmm = (m: number) => formatTime(m).padStart(5, '0')

  return (
    <BottomSheet title="Kdy jsi začal pracovat?" onClose={onClose}>
      <p className="sheet__lead">
        Od tohoto času se poskládá časová osa. Další projekty na sebe navážou a oběd se vloží sám.
      </p>
      <div className="start-grid">
        {QUICK_TIMES.map((t) => (
          <button
            key={t}
            className={'pill start-grid__pill' + (t === value ? ' pill--selected' : '')}
            aria-pressed={t === value}
            onClick={() => setValue(t)}
          >
            {formatTime(t)}
          </button>
        ))}
      </div>
      <label className="time-field">
        <span className="time-field__label">Jiný čas</span>
        <input
          type="time"
          className="time-field__input"
          value={hhmm(value)}
          onChange={(e) => {
            const parsed = parseTime(e.target.value)
            if (parsed !== null) setValue(parsed)
          }}
        />
        <Clock size={22} strokeWidth={1.5} aria-hidden className="time-field__icon" />
      </label>
      <button className="primary-button" onClick={() => onConfirm(value)}>
        Potvrdit
      </button>
    </BottomSheet>
  )
}
