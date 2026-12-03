import { NavLink } from 'react-router-dom'
import { Calendar, Clock, Plus } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import './TabBar.css'

function Tab({ to, label, Icon }: { to: string; label: string; Icon: LucideIcon }) {
  return (
    <NavLink to={to} end className={({ isActive }) => 'tab' + (isActive ? ' tab--active' : '')}>
      <Icon size={22} strokeWidth={1.5} aria-hidden />
      <span>{label}</span>
      <span className="tab__dot" />
    </NavLink>
  )
}

export function TabBar() {
  return (
    <nav className="tabbar" aria-label="Hlavní navigace">
      <Tab to="/" label="Pracuj" Icon={Clock} />
      <div className="tabbar__center">
        <NavLink to="/doplnit" className="tabbar__plus" aria-label="Doplnit den">
          <Plus size={22} strokeWidth={1.5} aria-hidden />
        </NavLink>
      </div>
      <Tab to="/analyzuj" label="Analyzuj" Icon={Calendar} />
    </nav>
  )
}
