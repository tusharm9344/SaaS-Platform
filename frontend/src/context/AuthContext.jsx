import {
  createContext,
  useContext,
  useEffect,
  useCallback,
  useMemo,
  useState,
} from 'react'

import * as authService from '../services/authService'

const AuthContext = createContext(null)

function getStoredObject(key) {
  const value = localStorage.getItem(key)

  if (!value) return null

  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    localStorage.removeItem(key)
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [organization, setOrganization] = useState(null)
  const [loading, setLoading] = useState(true)

  const saveSession = useCallback((data) => {
    if (!data?.token || !data?.user) {
      throw new Error('Authentication response is missing session data.')
    }

    localStorage.setItem('access_token', data.token)
    localStorage.setItem('user', JSON.stringify(data.user))
    localStorage.setItem(
      'organization',
      JSON.stringify(data.organization ?? null)
    )

    setUser(data.user)
    setOrganization(data.organization ?? null)
  }, [])

  const clearSession = useCallback(() => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('user')
    localStorage.removeItem('organization')
    setUser(null)
    setOrganization(null)
  }, [])

  const setActiveOrganization = useCallback((nextOrganization) => {
    if (!nextOrganization?.id || !nextOrganization?.slug) {
      throw new Error('Organization response is missing required data.')
    }

    localStorage.setItem('organization', JSON.stringify(nextOrganization))
    setOrganization(nextOrganization)
  }, [])

  useEffect(() => {
    let active = true

    const initializeAuth = async () => {
      const token = localStorage.getItem('access_token')

      if (!token) {
        localStorage.removeItem('user')
        localStorage.removeItem('organization')
        if (active) setLoading(false)
        return
      }

      const cachedUser = getStoredObject('user')
      const cachedOrganization = getStoredObject('organization')

      if (active) {
        setUser(cachedUser)
        setOrganization(cachedOrganization)
      }

      try {
        const data = await authService.getCurrentUser()
        if (active) saveSession(data)
      } catch (error) {
        if (error.response?.status === 401) {
          if (active) clearSession()
        } else {
          console.error('Unable to refresh the authenticated session.', error)
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    initializeAuth()

    return () => {
      active = false
    }
  }, [clearSession, saveSession])

  const signIn = useCallback(async (credentials) => {
    const data = await authService.login(credentials)
    saveSession(data)
    return data
  }, [saveSession])

  const signUp = useCallback(async (formData) => {
    const data = await authService.register(formData)
    saveSession(data)
    return data
  }, [saveSession])

  const signInWithGoogle = useCallback(async (credential) => {
    const data = await authService.googleLogin(credential)
    saveSession(data)
    return data
  }, [saveSession])

  const signOut = useCallback(async () => {
    try {
      if (localStorage.getItem('access_token')) {
        await authService.logout()
      }
    } finally {
      clearSession()
    }
  }, [clearSession])

  const value = useMemo(() => ({
    user,
    organization,
    loading,
    signIn,
    signUp,
    signInWithGoogle,
    signOut,
    setActiveOrganization,
  }), [
    user,
    organization,
    loading,
    signIn,
    signUp,
    signInWithGoogle,
    signOut,
    setActiveOrganization,
  ])

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider')
  }

  return context
}