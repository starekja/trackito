import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { TabBar } from './components/TabBar'
import { Pracuj } from './screens/Pracuj'
import { DoplnitDen } from './screens/DoplnitDen'
import { Analyzuj } from './screens/Analyzuj'
import { Nastav } from './screens/Nastav'

/** Obrazovky bez spodní lišty (celoobrazovkové formuláře). */
const FULLSCREEN = ['/doplnit']

export function App() {
  const { pathname } = useLocation()
  const showTabBar = !FULLSCREEN.includes(pathname)

  useEffect(() => {
    document.body.dataset.tabbar = String(showTabBar)
  }, [showTabBar])

  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<Pracuj />} />
        <Route path="/doplnit" element={<DoplnitDen />} />
        <Route path="/analyzuj" element={<Analyzuj />} />
        <Route path="/nastav" element={<Nastav />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {showTabBar && <TabBar />}
    </div>
  )
}
