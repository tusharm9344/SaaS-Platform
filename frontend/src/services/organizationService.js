import api from './api'

export const createOrganization = async (data) => {
  const response = await api.post('/organizations/', data)
  return response.data
}
