import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

/** Návrat na předchozí obrazovku. Když žádná není (otevřeno přímo), jde na Pracuj. */
export function useGoBack() {
  const navigate = useNavigate()
  return useCallback(() => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate('/', { replace: true })
  }, [navigate])
}
