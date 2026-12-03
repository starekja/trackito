import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BottomSheet } from '../components/BottomSheet'
import { recentNotes } from '../db/days'
import { formatHours } from '../domain/format'
import type { Project } from '../domain/types'

interface Props {
  project: Project
  hours: number
  note: string | undefined
  onSave: (note: string) => void
  onClose: () => void
}

/** Panel „Poznámka“ (mockup 04). Ťuknutí na ztmavené pozadí zavře bez uložení. */
export function NoteSheet({ project, hours, note, onSave, onClose }: Props) {
  const [text, setText] = useState(note ?? '')
  const recent = useLiveQuery(() => recentNotes(project.id), [project.id]) ?? []
  const suggestions = recent.filter((r) => r !== text.trim())

  return (
    <BottomSheet title="Poznámka" onClose={onClose}>
      <span className="note-sheet__project">
        <span className="dot" style={{ background: project.color }} />
        {project.name} · {formatHours(hours)} h
      </span>

      <label className="note-sheet__field">
        <span className="label">Co jsi dělal (nepovinné)</span>
        <textarea
          className="note-sheet__textarea"
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Např. revize vzorků s dodavatelem"
          autoFocus={!note}
        />
      </label>

      {suggestions.length > 0 && (
        <div className="note-sheet__recent">
          <span className="label">Naposledy u projektu</span>
          <div className="note-sheet__pills">
            {suggestions.map((s) => (
              <button key={s} className="pill note-sheet__pill" onClick={() => setText(s)}>
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      <button className="primary-button" onClick={() => onSave(text)}>
        Uložit poznámku
      </button>

      {note && (
        <button className="link-button note-sheet__delete" onClick={() => onSave('')}>
          Smazat poznámku
        </button>
      )}
    </BottomSheet>
  )
}
