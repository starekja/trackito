import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { cs } from 'date-fns/locale'
import { Settings } from 'lucide-react'

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Pracuj – vždy dnešní den. Obsah (DayEditor) přibude ve fázi 3. */
export function Pracuj() {
  const today = new Date()
  return (
    <main className="screen">
      <header className="screen-header">
        <div className="screen-header__titles">
          <h1 className="title">{capitalize(format(today, 'EEEE', { locale: cs }))}</h1>
          <span className="subtitle">{format(today, 'd. MMMM', { locale: cs })} · dnes</span>
        </div>
        <Link to="/nastav" className="icon-button" aria-label="Nastavení">
          <Settings size={24} strokeWidth={1.5} aria-hidden />
        </Link>
      </header>
      <p className="muted">Táhla a časová osa přibudou ve fázi 3.</p>
    </main>
  )
}
