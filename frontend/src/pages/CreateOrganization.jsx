import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useAuth } from '../context/AuthContext'
import { createOrganization } from '../services/organizationService'

function CreateOrganization() {
  const navigate = useNavigate()
  const { setActiveOrganization } = useAuth()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (saving) return

    setSaving(true)
    setError('')

    try {
      const organization = await createOrganization({ name, code })
      setActiveOrganization(organization)
      navigate('/', { replace: true })
    } catch (requestError) {
      const detail = requestError.response?.data?.detail
      const fieldError = Object.values(requestError.response?.data || {})
        .flat()
        .find((value) => typeof value === 'string')

      setError(detail || fieldError || 'Unable to create the organization.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">RuntimeRCA</div>
        <header className="auth-heading">
          <h1>Create your organization</h1>
          <p>Set up an organization to start monitoring your services.</p>
        </header>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-field">
            <label htmlFor="organization-name">Organization Name</label>
            <input
              id="organization-name"
              type="text"
              autoComplete="organization"
              maxLength={200}
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={saving}
            />
          </div>

          <div className="auth-field">
            <label htmlFor="organization-code">Organization Code</label>
            <input
              id="organization-code"
              type="text"
              autoCapitalize="characters"
              autoComplete="off"
              maxLength={50}
              required
              value={code}
              onChange={(event) => setCode(event.target.value)}
              disabled={saving}
            />
          </div>

          {error && <p role="alert">{error}</p>}

          <button className="auth-primary" type="submit" disabled={saving}>
            {saving ? 'Creating organization...' : 'Create organization'}
          </button>
        </form>
      </section>
    </main>
  )
}

export default CreateOrganization
