import { useState, type FormEvent } from 'react'
import { BottomSheet } from '../../components/BottomSheet'
import { updateSettings } from '../../db/days'
import { parseWorkTime, workTimeInput, type WorkTimeFieldDef } from '../../domain/workTime'

interface Props {
  def: WorkTimeFieldDef
  value: number
  onClose: () => void
}

/** Úprava jedné položky pracovní doby. */
export function WorkTimeSheet({ def, value, onClose }: Props) {
  const [text, setText] = useState(workTimeInput(def, value))
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const result = parseWorkTime(def, text)
    if ('error' in result) {
      setError(result.error)
      return
    }
    await updateSettings({ [def.field]: result.value })
    onClose()
  }

  return (
    <BottomSheet title={def.label} onClose={onClose}>
      <p className="sheet__lead">{def.hint}</p>
      <form className="field" onSubmit={handleSubmit} style={{ gap: 18 }}>
        <label className="time-field">
          <span className="time-field__label">{def.unit === 'time' ? 'Čas' : def.unit === 'min' ? 'Minuty' : 'Hodiny'}</span>
          <input
            className="time-field__input"
            type={def.unit === 'time' ? 'time' : 'text'}
            inputMode={def.unit === 'time' ? undefined : def.unit === 'min' ? 'numeric' : 'decimal'}
            value={text}
            autoFocus
            onChange={(e) => {
              setText(e.target.value)
              setError(null)
            }}
          />
          {def.unit !== 'time' && <span className="time-field__unit">{def.unit}</span>}
        </label>
        {error && <span className="error-text">{error}</span>}
        <button type="submit" className="primary-button">
          Uložit
        </button>
      </form>
    </BottomSheet>
  )
}
