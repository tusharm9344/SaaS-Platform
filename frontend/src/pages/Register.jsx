import { useCallback, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import GoogleAuthButton from '../components/GoogleAuthButton'
import { useAuth } from '../context/AuthContext'

export default function Register() {
  const { signUp, signInWithGoogle, user, loading } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
  })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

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

  if (loading) {
    return <div className="auth-loading">Loading RuntimeRCA...</div>
  }

  if (user) return <Navigate to="/" replace />

  const update = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      await signUp(form)
      navigate('/', { replace: true })
    } catch (err) {
      const data = err.response?.data
      setError(
        data?.detail ||
        Object.values(data || {}).flat().join(' ') ||
        'Registration failed.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card auth-card-register" aria-labelledby="register-heading">
        <div className="auth-brand">RuntimeRCA</div>

        <header className="auth-heading">
          <h1 id="register-heading">Create your account</h1>
          <p>Get started with your RuntimeRCA workspace.</p>
        </header>

        <div className="auth-social">
          <GoogleAuthButton
            onCredential={handleGoogleCredential}
            onError={handleGoogleError}
          />
        </div>

        {submitting && (
          <p className="auth-status" role="status">Creating your account...</p>
        )}

        {error && (
          <p className="auth-error" role="alert">{error}</p>
        )}

        <div className="auth-divider">
          <span>or continue with email</span>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="auth-name-fields">
            <div className="auth-field">
              <label htmlFor="register-first-name">First name</label>
              <input
                id="register-first-name"
                name="first_name"
                autoComplete="given-name"
                value={form.first_name}
                onChange={update}
                placeholder="First name"
              />
            </div>

            <div className="auth-field">
              <label htmlFor="register-last-name">Last name</label>
              <input
                id="register-last-name"
                name="last_name"
                autoComplete="family-name"
                value={form.last_name}
                onChange={update}
                placeholder="Last name"
              />
            </div>
          </div>

          <div className="auth-field">
            <label htmlFor="register-email">Email address</label>
            <input
              id="register-email"
              type="email"
              name="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={update}
              placeholder="name@example.com"
            />
          </div>

          <div className="auth-field">
            <label htmlFor="register-password">Password</label>
            <div className="auth-password">
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={form.password}
                onChange={update}
                placeholder="At least 8 characters"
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
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="auth-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </section>
    </main>
  )
}
