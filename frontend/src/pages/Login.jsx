import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

function Login() {
  const googleButtonRef = useRef(null)
  const navigate = useNavigate()
  const {
    signIn,
    signInWithGoogle,
    user,
    loading: authLoading,
  } = useAuth()

  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [credentials, setCredentials] = useState({
    email: '',
    password: '',
  })

  useEffect(() => {
    let cancelled = false

    const initializeGoogle = () => {
      if (cancelled || !window.google || !googleButtonRef.current) {
        return false
      }

      const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

      if (!clientId) {
        setError('Google OAuth Client ID is missing.')
        return true
      }

      window.google.accounts.id.initialize({
        client_id: clientId,

        callback: async (response) => {
          if (cancelled) return

          setSubmitting(true)
          setError('')

          try {
            await signInWithGoogle(response.credential)
            navigate('/', { replace: true })
          } catch (err) {
            setError(
              err.response?.data?.detail ||
              Object.values(err.response?.data || {}).flat().join(' ') ||
              'Google authentication failed. Please try again.'
            )
          } finally {
            setSubmitting(false)
          }
        },
      })

      window.google.accounts.id.renderButton(
        googleButtonRef.current,
        {
          theme: 'outline',
          size: 'large',
          shape: 'rectangular',
          text: 'continue_with',
          width: 320,
        }
      )

      return true
    }

    if (!initializeGoogle()) {
      const interval = setInterval(() => {
        if (initializeGoogle()) {
          clearInterval(interval)
        }
      }, 200)

      return () => {
        cancelled = true
        clearInterval(interval)
      }
    }

    return () => {
      cancelled = true
    }
  }, [navigate, signInWithGoogle])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')

    try {
      await signIn(credentials)
      navigate('/', { replace: true })
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        Object.values(err.response?.data || {}).flat().join(' ') ||
        'Unable to sign in. Check your email and password.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        Loading RuntimeRCA...
      </div>
    )
  }

  if (user) return <Navigate to="/" replace />

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-xl">

        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-white">
            Runtime<span className="text-blue-500">RCA</span>
          </h1>

          <p className="mt-3 text-sm text-slate-400">
            Understand incidents. Find root causes. Restore reliability.
          </p>
        </div>

        <div className="text-center">
          <h2 className="text-xl font-semibold text-white">
            Welcome back
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Sign in to your RuntimeRCA workspace.
          </p>
        </div>

        <div className="mt-8 flex justify-center">
          <div ref={googleButtonRef} />
        </div>

        {submitting && (
          <p className="mt-5 text-center text-sm text-blue-400">
            Signing you in...
          </p>
        )}

        {error && (
          <p className="mt-5 text-center text-sm text-red-400">
            {error}
          </p>
        )}

        <div className="my-7 flex items-center gap-3 text-xs text-slate-500">
          <div className="h-px flex-1 bg-slate-800" />
          <span>or sign in with email</span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            autoComplete="email"
            required
            value={credentials.email}
            onChange={(event) =>
              setCredentials({
                ...credentials,
                email: event.target.value,
              })
            }
            placeholder="Email address"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
          />

          <input
            type="password"
            autoComplete="current-password"
            required
            value={credentials.password}
            onChange={(event) =>
              setCredentials({
                ...credentials,
                password: event.target.value,
              })
            }
            placeholder="Password"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-blue-600 py-3 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
          >
            Sign in
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          Need an account?{' '}
          <Link to="/register" className="text-blue-400 hover:text-blue-300">
            Create one
          </Link>
        </p>

      </div>
    </div>
  )
}

export default Login