import { useGoBack } from '../lib/useGoBack'

/** Doplnit den – celoobrazovkový formulář bez spodní lišty. Obsah přibude ve fázi 6. */
export function DoplnitDen() {
  const goBack = useGoBack()
  return (
    <main className="screen screen--no-tabbar">
      <header className="form-header">
        <button className="text-button form-header__back" onClick={goBack}>
          Zrušit
        </button>
        <h1 className="form-header__title">Doplnit den</h1>
      </header>
      <p className="muted">Týdenní pás a editor dne přibudou ve fázi 6.</p>
    </main>
  )
}
