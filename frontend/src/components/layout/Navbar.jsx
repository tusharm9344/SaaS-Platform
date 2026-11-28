import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  Bell,
  Menu,
  X,
  Command,
  AlertCircle,
  LoaderCircle,
  User,
  LogOut,
  Settings,
} from 'lucide-react'

import { useAuth } from '../../context/AuthContext'
import { getIncidents } from '../../services/incidentService'

function Navbar() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()

  const [searchOpen, setSearchOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [incidents, setIncidents] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const inputRef = useRef(null)

  // Open search with Cmd + K or Ctrl + K
  useEffect(() => {
    const handleKeyDown = (event) => {
      const isShortcut =
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === 'k'

      if (isShortcut) {
        event.preventDefault()
        setSearchOpen(true)
      }

      if (event.key === 'Escape') {
        setSearchOpen(false)
        setProfileOpen(false)
        setNotificationsOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  // Focus input and fetch incidents when modal opens
  useEffect(() => {
    if (!searchOpen) return

    inputRef.current?.focus()

    const fetchSearchData = async () => {
      try {
        setLoading(true)
        setError(null)

        const data = await getIncidents()

        setIncidents(data.results || [])
      } catch (err) {
        console.error('Global search failed:', err)
        setError('Unable to load incidents. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    fetchSearchData()
  }, [searchOpen])

  // Filter incidents locally
  const filteredIncidents = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    if (!normalizedQuery) return incidents.slice(0, 5)

    return incidents.filter((incident) => {
      const searchableFields = [
        incident.title,
        incident.service_name,
        incident.environment,
        incident.status,
        incident.id,
      ]

      return searchableFields.some((field) =>
        String(field || '').toLowerCase().includes(normalizedQuery)
      )
    })
  }, [incidents, query])

  const openIncident = (incidentId) => {
    setSearchOpen(false)
    setQuery('')
    navigate(`/incidents/${incidentId}`)
  }

  const closeSearch = () => {
    setSearchOpen(false)
    setQuery('')
  }

  const handleLogout = async () => {
    try {
      await signOut()
    } catch (logoutError) {
      console.error('Remote logout failed; clearing the local session.', logoutError)
    } finally {
      navigate('/login', { replace: true })
    }
  }

  return (
    <>
      <header className="h-16 flex items-center justify-between px-5 border-b border-white/10 bg-[#0d121c]">
        <div className="flex items-center gap-4">
          <button
            onClick={() =>
              window.dispatchEvent(
                new Event('runtimeRCA:toggle-sidebar')
              )
            }
            className="text-gray-400 hover:text-white"
            aria-label="Open navigation menu"
          >
            <Menu size={21} />
          </button>

          <span className="text-sm text-gray-300">RuntimeRCA</span>
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={() => setSearchOpen(true)}
            className="hidden items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm text-gray-400 transition hover:bg-white/5 hover:text-white sm:flex"
            aria-label="Search incidents"
          >
            <Search size={16} />
            <span>Search</span>
            <span className="ml-3 rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-medium">
              ⌘ K
            </span>
          </button>

          <div className="relative">
            <button
              onClick={() => {
                setNotificationsOpen(!notificationsOpen)
                setProfileOpen(false)
              }}
              className="text-gray-400 hover:text-white"
              aria-label="Notifications"
              aria-expanded={notificationsOpen}
            >
              <Bell size={19} />
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 top-10 z-50 w-72 rounded-xl border border-white/10 bg-[#111722] p-5 shadow-xl">
                <p className="font-medium text-white">Notifications</p>
                <p className="mt-3 text-sm text-gray-500">
                  You're all caught up. No notifications yet.
                </p>
              </div>
            )}
          </div>

          <div className="relative">
            <button
              onClick={() => {
                setProfileOpen(!profileOpen)
                setNotificationsOpen(false)
              }}
              className="flex items-center gap-2 rounded-lg p-2 hover:bg-white/5"
              aria-label="Open profile menu"
              aria-expanded={profileOpen}
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600/20 text-blue-400">
                <User size={17} />
              </div>

              <span className="hidden text-sm text-gray-300 sm:block">
                {user?.first_name || user?.email || 'Account'}
              </span>
            </button>

            {profileOpen && (
              <div className="absolute right-0 top-12 z-50 w-64 rounded-xl border border-white/10 bg-[#111722] p-3 shadow-xl">
                <div className="border-b border-white/10 px-3 py-2">
                  <p className="font-medium text-white">
                    {user?.first_name || 'User'} {user?.last_name || ''}
                  </p>
                  <p className="mt-1 break-all text-xs text-gray-500">
                    {user?.email}
                  </p>
                </div>

                <button
                  onClick={() => {
                    navigate('/settings')
                    setProfileOpen(false)
                  }}
                  className="flex w-full items-center gap-3 px-3 py-3 text-sm text-gray-400 hover:text-white"
                >
                  <Settings size={16} />
                  Settings
                </button>

                <button
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-red-400 hover:bg-red-400/10"
                >
                  <LogOut size={16} />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Global Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center bg-black/30 px-4 pt-[15vh] backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeSearch()
            }
          }}
        >
          <div className="search-modal">

            {/* Search Input */}
            <div className="flex items-center gap-3 border-b border-[#e5e5ea] px-5">

              <Search size={19} className="shrink-0 text-[#86868b]" />

              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search incidents, services..."
                className="h-16 min-w-0 flex-1 bg-transparent text-sm text-[#1d1d1f] outline-none placeholder:text-[#a1a1a6]"
              />

              <button
                onClick={closeSearch}
                className="rounded-md p-1.5 text-[#86868b] transition hover:bg-[#f5f5f7]"
                aria-label="Close search"
              >
                <X size={17} />
              </button>

            </div>

            {/* Results */}
            <div
              className="search-results"
            >

              <p className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#a1a1a6]">
                {query ? 'Search results' : 'Recent incidents'}
              </p>

              {loading && (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#86868b]">
                  <LoaderCircle size={17} className="animate-spin" />
                  Loading incidents...
                </div>
              )}

              {!loading && error && (
                <div className="flex items-center gap-2 px-3 py-8 text-sm text-[#d92d20]">
                  <AlertCircle size={17} />
                  {error}
                </div>
              )}

              {!loading && !error && filteredIncidents.length === 0 && (
                <div className="py-12 text-center">
                  <Search
                    size={22}
                    className="mx-auto mb-3 text-[#c7c7cc]"
                  />
                  <p className="text-sm font-medium text-[#1d1d1f]">
                    No incidents found
                  </p>
                  <p className="mt-1 text-xs text-[#86868b]">
                    Try another search term.
                  </p>
                </div>
              )}

              {!loading && !error && filteredIncidents.map((incident) => (
                <button
                  key={incident.id}
                  onClick={() => openIncident(incident.id)}
                  className="search-result"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#fff0ef] text-[#ff3b30]">
                    <AlertCircle size={17} />
                  </div>

                  <div className="search-result-copy">

                    <p className="search-result-title">
                      {incident.title}
                    </p>

                    <p className="search-result-meta">
                      {incident.service_name} · {incident.environment}
                    </p>

                  </div>

                  <span className="shrink-0 rounded-md bg-[#f5f5f7] px-2 py-1 text-[10px] font-medium capitalize text-[#6e6e73]">
                    {incident.status}
                  </span>

                </button>
              ))}

            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-[#e5e5ea] px-5 py-3 text-[11px] text-[#a1a1a6]">
              <span>Runtime RCA Search</span>

              <div className="flex items-center gap-3">
                <span>ESC to close</span>
                <span className="flex items-center gap-1">
                  <Command size={12} />
                  K
                </span>
              </div>
            </div>

          </div>
        </div>
      )}
    </>
  )
}

export default Navbar