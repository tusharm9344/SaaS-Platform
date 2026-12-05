import api from './api'

export async function getContainers() {
  const response = await api.get('/containers/')
  return response.data
}

export async function updateContainerMonitoring(containerId, isMonitored) {
  const response = await api.patch(
    `/containers/${containerId}/monitoring/`,
    { is_monitored: isMonitored }
  )
  return response.data
}