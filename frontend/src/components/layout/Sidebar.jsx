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
          className="fixed inset-0 z-40 bg-black/25"
          onClick={() => setIsOpen(false)}
        />
      )}

      <aside
        className={`fixed left-0 top-0 z-50 h-screen w-64
          border-r border-[#d2d2d7] bg-white text-[#1d1d1f]
          flex flex-col transition-transform duration-300 ease-in-out
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex items-center justify-between p-6">
          <button onClick={() => navigateTo('/')}>
            <h1 className="text-xl font-semibold tracking-tight text-[#1d1d1f]">
              RuntimeRCA
            </h1>
          </button>

          <button
            onClick={() => setIsOpen(false)}
            className="rounded-lg p-2 text-[#6e6e73] transition hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
          >
            <X size={20} />
          </button>
        </div>

        <button
          onClick={() => navigateTo('/settings')}
          className="mx-4 mb-6 rounded-xl border border-[#d2d2d7] bg-[#f5f5f7] p-4 text-left transition hover:bg-[#ebebed]"
        >
          <p className="text-xs font-medium tracking-wide text-[#6e6e73]">WORKSPACE</p>
          <p className="mt-1 truncate text-sm font-medium text-[#1d1d1f]">
            {organization?.name || 'My Workspace'}
          </p>
          <p className="mt-1 text-xs text-[#6e6e73]">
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
                      ? 'bg-[#f5f5f7] text-[#1d1d1f]'
                      : 'text-[#1d1d1f] hover:bg-[#f5f5f7]'
                  }`}
              >
                <Icon
                  size={18}
                  className={active ? 'text-[#1d1d1f]' : 'text-[#6e6e73]'}
                />
                {name}
              </button>
            )
          })}
        </nav>

        <div className="border-t border-[#d2d2d7] p-3">
          <button
            onClick={() => navigateTo('/applications')}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#1d1d1f] py-3 text-sm text-white transition hover:bg-[#3a3a3c]"
          >
            <Plus size={17} />
            New Application
          </button>

          <button
            onClick={() => navigateTo('/settings')}
            className="mt-2 flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm text-[#3a3a3c] transition hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
          >
            <Settings size={18} />
            Settings
          </button>
        </div>
      </aside>
    </>
  )
}
