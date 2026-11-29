import { useEffect, useState } from 'react'
import {
  Settings as SettingsIcon,
  BrainCircuit,
  ShieldCheck,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Save,
  Zap,
  Building2,
  UserRound,
} from 'lucide-react'

import Sidebar from '../components/layout/Sidebar'
import Navbar from '../components/layout/Navbar'

import { getOrganizations } from '../services/applicationService'

import {
  getAIProviderConfig,
  saveAIProviderConfig,
  testAIProvider,
} from '../services/settingsService'

const providers = [
  {
    value: 'groq',
    label: 'Groq',
    description: 'Fast inference using Groq models',
    defaultModel: 'groq/openai/gpt-oss-120b',
  },
  {
    value: 'openai',
    label: 'OpenAI',
    description: 'OpenAI models',
    defaultModel: 'gpt-4o',
  },
  {
    value: 'anthropic',
    label: 'Anthropic',
    description: 'Claude models',
    defaultModel: 'claude-sonnet-4-20250514',
  },
  {
    value: 'gemini',
    label: 'Google Gemini',
    description: 'Google Gemini models',
    defaultModel: 'gemini/gemini-2.5-flash',
  },
  {
    value: 'openrouter',
    label: 'OpenRouter',
    description: 'Access multiple AI models',
    defaultModel: 'openrouter/openai/gpt-4o',
  },
  {
    value: 'ollama',
    label: 'Ollama',
    description: 'Locally hosted models',
    defaultModel: 'ollama/llama3',
  },
]

function Settings() {
  const [organizations, setOrganizations] = useState([])
  const [organizationId, setOrganizationId] = useState('')

  const [config, setConfig] = useState({
    provider: 'groq',
    model_name: 'groq/openai/gpt-oss-120b',
    api_key: '',
    api_base: '',
    is_enabled: true,
    has_api_key: false,
    configured: false,
  })

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)

  const [showKey, setShowKey] = useState(false)
  const [message, setMessage] = useState(null)

  const selectedOrganization = organizations.find(
    (org) => org.id === organizationId
  )

  const canManage = ['owner', 'admin'].includes(
    selectedOrganization?.role?.toLowerCase()
  )

  useEffect(() => {
    const loadOrganizations = async () => {
      try {
        setLoading(true)

        const data = await getOrganizations()
        setOrganizations(data)

        if (data.length > 0) {
          setOrganizationId(data[0].id)
        }
      } catch (err) {
        setMessage({
          type: 'error',
          text: 'Unable to load workspace information.',
        })
      } finally {
        setLoading(false)
      }
    }

    loadOrganizations()
  }, [])

  useEffect(() => {
    if (!organizationId) return

    const loadConfig = async () => {
      try {
        setLoading(true)

        const data = await getAIProviderConfig(organizationId)

        setConfig({
          provider: data.provider || 'groq',
          model_name: data.model_name || 'groq/openai/gpt-oss-120b',
          api_key: '',
          api_base: data.api_base || '',
          is_enabled: data.is_enabled ?? true,
          has_api_key: data.has_api_key || false,
          configured: data.configured || false,
        })
      } catch (err) {
        setMessage({
          type: 'error',
          text: 'Unable to load AI provider configuration.',
        })
      } finally {
        setLoading(false)
      }
    }

    loadConfig()
  }, [organizationId])

  const handleProviderChange = (providerValue) => {
    const provider = providers.find(
      (item) => item.value === providerValue
    )

    setConfig((previous) => ({
      ...previous,
      provider: providerValue,
      model_name: provider?.defaultModel || '',
    }))
  }

  const handleSave = async () => {
    try {
      setSaving(true)
      setMessage(null)

      const payload = {
        provider: config.provider,
        model_name: config.model_name,
        api_base: config.api_base,
        is_enabled: config.is_enabled,
      }

      if (config.api_key.trim()) {
        payload.api_key = config.api_key.trim()
      }

      const result = await saveAIProviderConfig(
        organizationId,
        payload
      )

      setConfig((previous) => ({
        ...previous,
        api_key: '',
        has_api_key: result.has_api_key,
        configured: true,
      }))

      setMessage({
        type: 'success',
        text: 'AI provider configuration saved successfully.',
      })
    } catch (err) {
      setMessage({
        type: 'error',
        text:
          err.response?.data?.detail ||
          'Unable to save AI provider configuration.',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleTest = async () => {
    try {
      setTesting(true)
      setMessage(null)

      const result = await testAIProvider(organizationId)

      setMessage({
        type: 'success',
        text: result.message || 'AI provider connection successful.',
      })
    } catch (err) {
      setMessage({
        type: 'error',
        text:
          err.response?.data?.detail ||
          'AI provider connection failed.',
      })
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <Navbar />

        <div className="page-container">
          <div className="mb-8">
            <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
              <SettingsIcon size={15} />
              Configuration
              <span>/</span>
              Settings
            </div>

            <h1 className="text-2xl font-semibold text-gray-900">
              Settings
            </h1>

            <p className="text-sm text-gray-500 mt-1">
              Manage your workspace and RuntimeRCA configuration.
            </p>
          </div>

          {message && (
            <div
              className={`flex items-center gap-2 p-3 mb-6 rounded-lg text-sm ${
                message.type === 'success'
                  ? 'bg-green-50 text-green-700'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {message.type === 'success' ? (
                <CheckCircle2 size={17} />
              ) : (
                <AlertCircle size={17} />
              )}

              {message.text}
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-20 text-gray-500">
              <LoaderCircle size={22} className="animate-spin mr-2" />
              Loading settings...
            </div>
          ) : (
            <div className="space-y-6">

              {/* Workspace */}

              <section className="settings-panel">
                <div className="panel-header">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                      <Building2 size={19} />
                    </div>

                    <div>
                      <h2 className="font-semibold text-gray-900">
                        Workspace
                      </h2>
                      <p className="text-sm text-gray-500 mt-1">
                        Organization and membership information.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="panel-content space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Organization
                    </label>

                    <select
                      value={organizationId}
                      onChange={(e) => setOrganizationId(e.target.value)}
                      className="input-field w-full max-w-lg"
                    >
                      {organizations.map((organization) => (
                        <option
                          key={organization.id}
                          value={organization.id}
                        >
                          {organization.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedOrganization && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <InfoItem
                        icon={<Building2 size={17} />}
                        label="Organization slug"
                        value={selectedOrganization.slug}
                      />

                      <InfoItem
                        icon={<UserRound size={17} />}
                        label="Your workspace role"
                        value={selectedOrganization.role}
                      />
                    </div>
                  )}

                  {!canManage && (
                    <p className="text-xs text-gray-500">
                      Only workspace owners and administrators can modify AI settings.
                    </p>
                  )}
                </div>
              </section>

              {/* AI Provider */}

              <section className="settings-panel">
                <div className="panel-header">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-purple-50 text-purple-600">
                      <BrainCircuit size={19} />
                    </div>

                    <div>
                      <h2 className="font-semibold text-gray-900">
                        AI Provider Configuration
                      </h2>

                      <p className="text-sm text-gray-500 mt-1">
                        Configure the AI model used for incident investigations.
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-xs px-2.5 py-1 rounded-full ${
                      config.configured && config.has_api_key
                        ? 'bg-green-50 text-green-700'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {config.configured && config.has_api_key
                      ? 'Configured'
                      : 'Not configured'}
                  </span>
                </div>

                <div className="panel-content space-y-5">

                  <div className="flex items-center justify-between p-4 rounded-lg bg-gray-50">
                    <div className="flex items-center gap-3">
                      <Zap size={19} className="text-purple-600" />

                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          Enable AI investigations
                        </p>

                        <p className="text-xs text-gray-500 mt-1">
                          Allow RuntimeRCA to use your configured AI provider.
                        </p>
                      </div>
                    </div>

                    <input
                      type="checkbox"
                      checked={config.is_enabled}
                      disabled={!canManage}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          is_enabled: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-blue-600"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        AI Provider
                      </label>

                      <select
                        value={config.provider}
                        disabled={!canManage}
                        onChange={(e) =>
                          handleProviderChange(e.target.value)
                        }
                        className="input-field w-full"
                      >
                        {providers.map((provider) => (
                          <option
                            key={provider.value}
                            value={provider.value}
                          >
                            {provider.label}
                          </option>
                        ))}
                      </select>

                      <p className="text-xs text-gray-500 mt-2">
                        {
                          providers.find(
                            (item) => item.value === config.provider
                          )?.description
                        }
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Model Name
                      </label>

                      <input
                        type="text"
                        value={config.model_name}
                        disabled={!canManage}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            model_name: e.target.value,
                          })
                        }
                        placeholder="Enter model name"
                        className="input-field w-full"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      API Key
                    </label>

                    <div className="relative">
                      <input
                        type={showKey ? 'text' : 'password'}
                        value={config.api_key}
                        disabled={!canManage}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            api_key: e.target.value,
                          })
                        }
                        placeholder={
                          config.has_api_key
                            ? 'API key already configured — enter a new key to replace it'
                            : 'Enter your API key'
                        }
                        className="input-field w-full pr-11"
                      />

                      <button
                        type="button"
                        onClick={() => setShowKey(!showKey)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                      >
                        {showKey ? (
                          <EyeOff size={17} />
                        ) : (
                          <Eye size={17} />
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-2 mt-2 text-xs text-green-700">
                      <ShieldCheck size={15} />
                      API keys are encrypted before being stored.
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Custom API Base URL
                      <span className="text-gray-400 font-normal">
                        {' '}(Optional)
                      </span>
                    </label>

                    <input
                      type="url"
                      value={config.api_base}
                      disabled={!canManage}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          api_base: e.target.value,
                        })
                      }
                      placeholder="https://your-custom-api-endpoint.com"
                      className="input-field w-full"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-gray-100">
                    <p className="text-xs text-gray-500">
                      Your existing API key is never displayed again.
                    </p>

                    {canManage && (
                      <div className="flex items-center gap-3">
                        <button
                          onClick={handleTest}
                          disabled={
                            testing ||
                            !config.configured ||
                            !config.has_api_key
                          }
                          className="button-primary flex items-center gap-2"
                        >
                          {testing ? (
                            <LoaderCircle
                              size={16}
                              className="animate-spin"
                            />
                          ) : (
                            <Zap size={16} />
                          )}

                          Test Connection
                        </button>

                        <button
                          onClick={handleSave}
                          disabled={saving}
                          className="button-primary flex items-center gap-2"
                        >
                          {saving ? (
                            <LoaderCircle
                              size={16}
                              className="animate-spin"
                            />
                          ) : (
                            <Save size={16} />
                          )}

                          Save Configuration
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Account information */}

              <section className="settings-panel">
                <div className="panel-header">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-green-50 text-green-600">
                      <ShieldCheck size={19} />
                    </div>

                    <div>
                      <h2 className="font-semibold text-gray-900">
                        Security & Access
                      </h2>

                      <p className="text-sm text-gray-500 mt-1">
                        Information about your workspace permissions.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="panel-content">
                  <div className="flex items-start gap-3">
                    <ShieldCheck
                      size={20}
                      className="text-green-600 mt-0.5"
                    />

                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        Organization-scoped access
                      </p>

                      <p className="text-sm text-gray-500 mt-1">
                        RuntimeRCA restricts workspace data and AI provider
                        configuration according to your organization membership
                        and permissions.
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

function InfoItem({ icon, label, value }) {
  return (
    <div className="flex items-center gap-3">
      <div className="p-2 rounded-lg bg-gray-100 text-gray-500">
        {icon}
      </div>

      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-sm font-medium text-gray-900 capitalize">
          {value || '—'}
        </p>
      </div>
    </div>
  )
}

export default Settings