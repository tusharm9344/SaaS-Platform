import api from './api'

export const register = async (data) => {
  const response = await api.post('/auth/register/', data)
  return response.data
}

export const login = async (credentials) => {
  const response = await api.post('/auth/login/', credentials)
  return response.data
}

export const googleLogin = async (credential) => {
  const response = await api.post('/auth/google/', {
    credential,
  })

  return response.data
}

export const getCurrentUser = async () => {
  const response = await api.get('/auth/me/')
  return response.data
}

export const logout = async () => {
  const response = await api.post('/auth/logout/')
  return response.data
}