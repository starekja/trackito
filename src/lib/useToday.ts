import { useEffect, useState } from 'react'
import { toISODate } from '../domain/dates'

/** Dnešní datum 'YYYY-MM-DD'. Po půlnoci nebo návratu do aplikace se samo přepne. */
export function useToday(): string {
  const [today, setToday] = useState(() => toISODate(new Date()))
  useEffect(() => {
    const check = () => setToday(toISODate(new Date()))
    const interval = window.setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return today
}
