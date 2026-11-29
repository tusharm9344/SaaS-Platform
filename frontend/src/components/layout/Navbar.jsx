import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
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
  const location = useLocation()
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
  const profileRef = useRef(null)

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

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (!profileRef.current?.contains(event.target)) {
        setProfileOpen(false)
      }
    }

    document.addEventListener('pointerdown', handleOutsideClick)

    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick)
    }
  }, [])

  useEffect(() => {
    setProfileOpen(false)
  }, [location.pathname])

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

  const displayName =
    [user?.first_name, user?.last_name].filter(Boolean).join(' ') ||
    user?.email ||
    'Account'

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
      <header className="min-h-16 flex items-center justify-between border-b border-[#d2d2d7] bg-white px-4 py-2 text-[#1d1d1f] sm:px-5">
        <div className="flex items-center gap-4">
          <button
            onClick={() =>
              window.dispatchEvent(
                new Event('runtimeRCA:toggle-sidebar')
              )
            }
            className="rounded-lg p-2 text-[#6e6e73] transition hover:bg-[#f5f5f7] hover:text-[#1d1d1f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6e6e73]"
            aria-label="Open navigation menu"
          >
            <Menu size={21} />
          </button>

          <span className="text-sm font-medium text-[#1d1d1f]">RuntimeRCA</span>
        </div>

        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <button
            onClick={() => setSearchOpen(true)}
            className="hidden items-center gap-2 rounded-lg border border-[#d2d2d7] bg-[#f5f5f7] px-3 py-2 text-sm text-[#6e6e73] transition hover:bg-[#ebebed] hover:text-[#1d1d1f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6e6e73] sm:flex"
            aria-label="Search incidents"
          >
            <Search size={16} />
            <span>Search</span>
            <span className="ml-3 rounded border border-[#d2d2d7] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#6e6e73]">
              ⌘ K
            </span>
          </button>

          <div className="relative">
            <button
              onClick={() => {
                setNotificationsOpen(!notificationsOpen)
                setProfileOpen(false)
              }}
              className="rounded-lg p-2 text-[#6e6e73] transition hover:bg-[#f5f5f7] hover:text-[#1d1d1f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6e6e73]"
              aria-label="Notifications"
              aria-expanded={notificationsOpen}
            >
              <Bell size={19} />
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 top-10 z-50 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-[#d2d2d7] bg-white p-5 text-[#1d1d1f] shadow-lg">
                <p className="font-medium text-[#1d1d1f]">Notifications</p>
                <p className="mt-3 text-sm text-[#6e6e73]">
                  You're all caught up. No notifications yet.
                </p>
              </div>
            )}
          </div>

          <div className="relative" ref={profileRef}>
            <button
              onClick={() => {
                setProfileOpen((open) => !open)
                setNotificationsOpen(false)
              }}
              className="flex min-w-0 items-center gap-2 rounded-lg px-2 py-2 text-left transition hover:bg-[#f5f5f7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6e6e73] sm:gap-3 sm:px-3"
              aria-label="Open profile menu"
              aria-expanded={profileOpen}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f5f5f7] text-[#1d1d1f]">
                <User size={17} />
              </div>

              <span className="max-w-[42vw] break-all text-sm leading-tight text-[#1d1d1f] sm:max-w-[18rem]">
                {displayName}
              </span>
            </button>

            {profileOpen && (
              <div className="absolute right-0 top-12 z-50 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-[#d2d2d7] bg-white p-3 text-[#1d1d1f] shadow-lg">
                <div className="border-b border-[#e5e5ea] px-3 py-3">
                  <p className="break-words font-medium text-[#1d1d1f]">
                    {displayName}
                  </p>
                  <p className="mt-1 break-all text-xs leading-5 text-[#6e6e73]">
                    {user?.email}
                  </p>
                </div>

                <button
                  onClick={() => {
                    navigate('/settings')
                    setProfileOpen(false)
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-[#3a3a3c] hover:bg-[#f5f5f7]"
                >
                  <Settings size={16} />
                  Settings
                </button>

                <button
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-[#3a3a3c] hover:bg-[#f5f5f7]"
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