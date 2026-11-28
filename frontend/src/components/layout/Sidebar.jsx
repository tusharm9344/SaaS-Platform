import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Layers,
  Server,
  AlertCircle,
  Settings,
  Container,
  X,
  Plus,
} from 'lucide-react'

import { useAuth } from '../../context/AuthContext'

const menuItems = [
  { name: 'Overview', path: '/', icon: LayoutDashboard },
  { name: 'Applications', path: '/applications', icon: Layers },
  { name: 'Services', path: '/services', icon: Server },
  { name: 'Containers', path: '/containers', icon: Container },
  { name: 'Incidents', path: '/incidents', icon: AlertCircle },
]

export default function Sidebar() {
  const [isOpen, setIsOpen] = useState(false)

  const location = useLocation()
  const navigate = useNavigate()
  const { organization } = useAuth()

  useEffect(() => {
    const toggle = () => setIsOpen((previous) => !previous)
    const close = () => setIsOpen(false)

    window.addEventListener('runtimeRCA:toggle-sidebar', toggle)
    window.addEventListener('runtimeRCA:close-sidebar', close)

    return () => {
      window.removeEventListener('runtimeRCA:toggle-sidebar', toggle)
      window.removeEventListener('runtimeRCA:close-sidebar', close)
    }
  }, [])

  const navigateTo = (path) => {
    navigate(path)
    setIsOpen(false)
  }

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60"
          onClick={() => setIsOpen(false)}
        />
      )}

      <aside
        className={`fixed left-0 top-0 z-50 h-screen w-64
          bg-[#0d121c] border-r border-white/10
          flex flex-col transition-transform duration-300 ease-in-out
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex items-center justify-between p-6">
          <button onClick={() => navigateTo('/')}>
            <h1 className="text-xl font-bold text-white">
              Runtime<span className="text-blue-500">RCA</span>
            </h1>
          </button>

          <button
            onClick={() => setIsOpen(false)}
            className="text-gray-400 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        <button
          onClick={() => navigateTo('/settings')}
          className="mx-4 mb-6 rounded-xl border border-white/10 bg-white/5 p-4 text-left hover:bg-white/10"
        >
          <p className="text-xs text-gray-500">WORKSPACE</p>
          <p className="mt-1 text-sm font-medium text-white truncate">
            {organization?.name || 'My Workspace'}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Manage workspace
          </p>
        </button>

        <nav className="px-3 space-y-1 flex-1">
          {menuItems.map(({ name, path, icon: Icon }) => {
            const active =
              location.pathname === path ||
              (path !== '/' && location.pathname.startsWith(path))

            return (
              <button
                key={path}
                onClick={() => navigateTo(path)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition
                  ${
                    active
                      ? 'bg-blue-600/15 text-blue-400'
                      : 'text-gray-400 hover:bg-white/5 hover:text-white'
                  }`}
              >
                <Icon size={18} />
                {name}
              </button>
            )
          })}
        </nav>

        <div className="p-3 border-t border-white/10">
          <button
            onClick={() => navigateTo('/applications')}
            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg py-3 text-sm"
          >
            <Plus size={17} />
            New Application
          </button>

          <button
            onClick={() => navigateTo('/settings')}
            className="w-full flex items-center gap-3 px-4 py-3 mt-2 text-sm text-gray-400 hover:text-white"
          >
            <Settings size={18} />
            Settings
          </button>
        </div>
      </aside>
    </>
  )
}
