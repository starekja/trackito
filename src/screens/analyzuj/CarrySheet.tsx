import { useState, type FormEvent } from 'react'
import { BottomSheet } from '../../components/BottomSheet'
import { clearCarryOverride, setCarryOverride } from '../../db/overtime'
import { formatHours } from '../../domain/format'
import { formatSigned, parseSignedHours, type MonthKey } from '../../domain/overtime'

interface Props {
  /** Měsíc, DO kterého se převádí. */
  month: MonthKey
  /** „z listopadu“ (nadpis panelu: Převod z listopadu) */
  fromLabel: string
  /** „prosince“ */
  monthGenitive: string
  carry: number
  carryComputed: number
  overridden: boolean
  onClose: () => void
}

/** Přepsání převodu přesčasů z předchozího měsíce čtvrtletí. */
export function CarrySheet({ month, fromLabel, monthGenitive, carry, carryComputed, overridden, onClose }: Props) {
  const [text, setText] = useState(formatHours(carry))
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const result = parseSignedHours(text)
    if ('error' in result) {
      setError(result.error)
      return
    }
    if (result.value === carryComputed) await clearCarryOverride(month)
    else await setCarryOverride(month, result.value)
    onClose()
  }

  async function handleReset() {
    await clearCarryOverride(month)
    onClose()
  }

  return (
    <BottomSheet title={`Převod ${fromLabel}`} onClose={onClose}>
      <p className="sheet__lead">
        Stav přesčasů na konci předchozího měsíce. Hodiny z {monthGenitive} se k němu přičítají samy.
      </p>
      <form className="field" onSubmit={handleSubmit} style={{ gap: 18 }}>
        <label className="time-field">
          <span className="time-field__label">Hodiny (i se znaménkem)</span>
          <input
            className="time-field__input"
            type="text"
            inputMode="text"
            value={text}
            autoFocus
            onChange={(e) => {
              setText(e.target.value)
              setError(null)
            }}
          />
          <span className="time-field__unit">h</span>
        </label>
        {error && <span className="error-text">{error}</span>}
        <button type="submit" className="primary-button">
          Uložit převod
        </button>
      </form>
      {overridden && (
        <button className="link-button" onClick={handleReset}>
          Vrátit vypočtený převod ({formatSigned(carryComputed)} h)
        </button>
      )}
    </BottomSheet>
  )
}
