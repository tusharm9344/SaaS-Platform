import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Register() {
  const { signUp, user, loading } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
  })

  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (loading) return null
  if (user) return <Navigate to="/" replace />

  const update = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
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
    <div className="min-h-screen bg-[#080b12] text-white flex items-center justify-center px-5">
      <div className="w-full max-w-md">
        <div className="text-center mb-9">
          <h1 className="text-3xl font-bold">
            Runtime<span className="text-blue-500">RCA</span>
          </h1>
          <p className="text-gray-400 mt-2">
            Create your RuntimeRCA workspace.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-[#111722] border border-white/10 rounded-2xl p-7 space-y-4"
        >
          {error && (
            <div className="text-sm text-red-400 bg-red-400/10 p-3 rounded-lg">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <input
              name="first_name"
              value={form.first_name}
              onChange={update}
              placeholder="First name"
              className="bg-[#080b12] border border-white/10 rounded-lg px-3 py-3 outline-none focus:border-blue-500"
            />

            <input
              name="last_name"
              value={form.last_name}
              onChange={update}
              placeholder="Last name"
              className="bg-[#080b12] border border-white/10 rounded-lg px-3 py-3 outline-none focus:border-blue-500"
            />
          </div>

          <input
            type="email"
            name="email"
            required
            value={form.email}
            onChange={update}
            placeholder="Email address"
            className="w-full bg-[#080b12] border border-white/10 rounded-lg px-4 py-3 outline-none focus:border-blue-500"
          />

          <input
            type="password"
            name="password"
            required
            minLength={8}
            value={form.password}
            onChange={update}
            placeholder="Password (minimum 8 characters)"
            className="w-full bg-[#080b12] border border-white/10 rounded-lg px-4 py-3 outline-none focus:border-blue-500"
          />

          <button
            disabled={submitting}
            className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg py-3 font-medium"
          >
            {submitting ? 'Creating account...' : 'Create account'}
          </button>

          <p className="text-center text-sm text-gray-400">
            Already have an account?{' '}
            <Link to="/login" className="text-blue-400">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}