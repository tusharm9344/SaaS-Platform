import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Server,
  Search,
  RefreshCw,
  Power,
  Box,
  Activity,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  Layers,
} from 'lucide-react'

import Sidebar from '../components/layout/Sidebar'
import Navbar from '../components/layout/Navbar'

import {
  getServices,
  getServiceContainers,
  updateService,
} from '../services/serviceService'

function Services() {
  const [services, setServices] = useState([])
  const [containers, setContainers] = useState([])

  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState(null)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const [serviceData, containerData] = await Promise.all([
        getServices(),
        getServiceContainers(),
      ])

      setServices(serviceData)
      setContainers(containerData)
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        'Unable to load services. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const getContainerCount = (serviceId) => {
    return containers.filter(
      (container) => container.service === serviceId
    ).length
  }

  const stats = useMemo(() => {
    const active = services.filter((service) => service.is_active).length

    return {
      total: services.length,
      active,
      inactive: services.length - active,
      containers: containers.length,
    }
  }, [services, containers])

  const filteredServices = useMemo(() => {
    return services.filter((service) => {
      const query = search.toLowerCase()

      const matchesSearch = [
        service.name,
        service.application_name,
        service.environment,
      ].some((value) => String(value || '').toLowerCase().includes(query))

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && service.is_active) ||
        (statusFilter === 'inactive' && !service.is_active)

      return matchesSearch && matchesStatus
    })
  }, [services, search, statusFilter])

  const handleToggle = async (service) => {
    try {
      setUpdatingId(service.id)
      setError('')

      const updated = await updateService(service.id, {
        is_active: !service.is_active,
      })

      setServices((previous) =>
        previous.map((item) =>
          item.id === service.id
            ? { ...item, ...updated }
            : item
        )
      )
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        'Unable to update service status.'
      )
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <Navbar />

        <div className="page-container">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <div>
              <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
                <Layers size={15} />
                Infrastructure
                <span>/</span>
                Services
              </div>

              <h1 className="text-2xl font-semibold text-gray-900">
                Services
              </h1>

              <p className="text-sm text-gray-500 mt-1">
                Monitor and manage the services discovered across your applications.
              </p>
            </div>

            <button
              onClick={loadData}
              disabled={loading}
              className="button-primary flex items-center gap-2"
            >
              <RefreshCw
                size={16}
                className={loading ? 'animate-spin' : ''}
              />
              Refresh
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 mb-5 rounded-lg bg-red-50 text-red-700 text-sm">
              <AlertCircle size={17} />
              {error}
            </div>
          )}

          {/* Statistics */}

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-7">
            <StatCard
              label="Total Services"
              value={stats.total}
              icon={<Server size={19} />}
            />

            <StatCard
              label="Active Services"
              value={stats.active}
              icon={<CheckCircle2 size={19} />}
            />

            <StatCard
              label="Inactive Services"
              value={stats.inactive}
              icon={<Power size={19} />}
            />

            <StatCard
              label="Discovered Containers"
              value={stats.containers}
              icon={<Box size={19} />}
            />
          </div>

          {/* Services table */}

          <section className="settings-panel">
            <div className="panel-header flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-semibold text-gray-900">
                  All Services
                </h2>
                <p className="text-sm text-gray-500 mt-1">
                  {filteredServices.length} services found
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    type="text"
                    placeholder="Search services..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="input-field pl-9"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="input-field"
                >
                  <option value="all">All statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="panel-content">
              {loading ? (
                <div className="flex justify-center items-center py-16 text-gray-500">
                  <LoaderCircle size={22} className="animate-spin mr-2" />
                  Loading services...
                </div>
              ) : filteredServices.length === 0 ? (
                <div className="text-center py-16">
                  <Server
                    size={34}
                    className="mx-auto mb-3 text-gray-300"
                  />

                  <h3 className="font-medium text-gray-800">
                    No services found
                  </h3>

                  <p className="text-sm text-gray-500 mt-1">
                    Services will appear here once your discovery agent identifies them.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="data-table w-full">
                    <thead>
                      <tr>
                        <th>Service</th>
                        <th>Application</th>
                        <th>Environment</th>
                        <th>Containers</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredServices.map((service) => {
                        const count = getContainerCount(service.id)

                        return (
                          <tr key={service.id}>
                            <td>
                              <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                                  <Server size={17} />
                                </div>

                                <div>
                                  <p className="font-medium text-gray-900">
                                    {service.name}
                                  </p>

                                  <p className="text-xs text-gray-400">
                                    {String(service.id).slice(0, 8)}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td>
                              {service.application_name || '—'}
                            </td>

                            <td>
                              <span className="px-2 py-1 rounded-md bg-gray-100 text-gray-600 text-xs">
                                {service.environment || 'default'}
                              </span>
                            </td>

                            <td>
                              <div className="flex items-center gap-2">
                                <Box size={15} className="text-gray-400" />
                                {count}
                              </div>
                            </td>

                            <td>
                              <span
                                className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${
                                  service.is_active
                                    ? 'bg-green-50 text-green-700'
                                    : 'bg-gray-100 text-gray-600'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    service.is_active
                                      ? 'bg-green-500'
                                      : 'bg-gray-400'
                                  }`}
                                />

                                {service.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </td>

                            <td>
                              <button
                                onClick={() => handleToggle(service)}
                                disabled={updatingId === service.id}
                                className={`inline-flex items-center gap-2 text-xs font-medium px-3 py-2 rounded-lg border transition ${
                                  service.is_active
                                    ? 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                    : 'border-green-200 text-green-700 hover:bg-green-50'
                                }`}
                              >
                                {updatingId === service.id ? (
                                  <LoaderCircle
                                    size={14}
                                    className="animate-spin"
                                  />
                                ) : (
                                  <Power size={14} />
                                )}

                                {service.is_active ? 'Disable' : 'Enable'}
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}

function StatCard({ label, value, icon }) {
  return (
    <div className="settings-panel p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{label}</p>
        <div className="text-blue-600 bg-blue-50 p-2 rounded-lg">
          {icon}
        </div>
      </div>

      <p className="text-2xl font-semibold text-gray-900 mt-3">
        {value}
      </p>
    </div>
  )
}

export default Services