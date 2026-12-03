import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { cs } from 'date-fns/locale'
import { Settings } from 'lucide-react'
import { DayEditor } from '../editor/DayEditor'
import { fromISODate } from '../domain/dates'
import { useToday } from '../lib/useToday'

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Pracuj – vždy dnešní den. */
export function Pracuj() {
  const today = useToday()
  const date = fromISODate(today)
  return (
    <main className="screen">
      <header className="screen-header">
        <div className="screen-header__titles">
          <h1 className="title">{capitalize(format(date, 'EEEE', { locale: cs }))}</h1>
          <span className="subtitle">{format(date, 'd. MMMM', { locale: cs })} · dnes</span>
        </div>
        <Link to="/nastav" className="icon-button" aria-label="Nastavení">
          <Settings size={24} strokeWidth={1.5} aria-hidden />
        </Link>
      </header>
      <DayEditor key={today} date={today} saveLabel="Uložit den" />
    </main>
  )
}
