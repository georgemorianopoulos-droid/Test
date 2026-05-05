import { NavLink, Outlet } from 'react-router-dom'
import { Upload, BookOpen, ClipboardList, Sparkles } from 'lucide-react'

const navItems = [
  { to: '/upload', label: 'Upload Papers', icon: Upload },
  { to: '/questions', label: 'Question Bank', icon: BookOpen },
  { to: '/exam-builder', label: 'Exam Builder', icon: ClipboardList },
  { to: '/generator', label: 'Generator', icon: Sparkles },
]

export default function Layout() {
  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-56 flex-shrink-0 bg-ib-blue text-white flex flex-col">
        <div className="px-5 py-6 border-b border-blue-800">
          <h1 className="text-lg font-bold leading-tight">IB Exam Builder</h1>
          <p className="text-xs text-blue-300 mt-0.5">Math AA / AI</p>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'text-blue-200 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="px-5 py-4 text-xs text-blue-400 border-t border-blue-800">
          Local — private access only
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  )
}
