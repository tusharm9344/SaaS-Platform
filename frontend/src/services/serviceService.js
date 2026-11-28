import api from './api'

export const getServices = async () => {
  const response = await api.get('/services/')

  // Your backend currently returns a raw serialized list.
  return Array.isArray(response.data)
    ? response.data
    : response.data.results || []
}

export const getServiceContainers = async () => {
  const response = await api.get('/containers/')

  // Your containers endpoint returns { count, containers }.
  return response.data.containers || []
}

export const updateService = async (serviceId, data) => {
  const response = await api.patch(
    `/services/${serviceId}/`,
    data
  )

  return response.data
}