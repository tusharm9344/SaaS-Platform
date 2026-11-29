import { useCallback, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import GoogleAuthButton from '../components/GoogleAuthButton'
import { useAuth } from '../context/AuthContext'

function Login() {
  const navigate = useNavigate()
  const {
    signIn,
    signInWithGoogle,
    user,
    loading: authLoading,
  } = useAuth()

  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [credentials, setCredentials] = useState({
    email: '',
    password: '',
  })

  const handleGoogleCredential = useCallback(async (credential) => {
    setSubmitting(true)
    setError('')

    try {
      await signInWithGoogle(credential)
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
  }, [navigate, signInWithGoogle])

  const handleGoogleError = useCallback((message) => {
    setError(message)
  }, [])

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
    return <div className="auth-loading">Loading RuntimeRCA...</div>
  }

  if (user) return <Navigate to="/" replace />

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-heading">
        <div className="auth-brand">RuntimeRCA</div>

        <header className="auth-heading">
          <h1 id="login-heading">Welcome back</h1>
          <p>Sign in to your RuntimeRCA workspace.</p>
        </header>

        <div className="auth-social">
          <GoogleAuthButton
            onCredential={handleGoogleCredential}
            onError={handleGoogleError}
          />
        </div>

        {submitting && (
          <p className="auth-status" role="status">Signing you in...</p>
        )}

        {error && (
          <p className="auth-error" role="alert">{error}</p>
        )}

        <div className="auth-divider">
          <span>or continue with email</span>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="auth-field">
            <label htmlFor="login-email">Email address</label>
            <input
              id="login-email"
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
              placeholder="name@example.com"
            />
          </div>

          <div className="auth-field">
            <label htmlFor="login-password">Password</label>
            <div className="auth-password">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={credentials.password}
                onChange={(event) =>
                  setCredentials({
                    ...credentials,
                    password: event.target.value,
                  })
                }
                placeholder="Enter your password"
              />
              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="auth-primary"
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="auth-footer">
          Need an account? <Link to="/register">Create one</Link>
        </p>
      </section>
    </main>
  )
}

export default Login
