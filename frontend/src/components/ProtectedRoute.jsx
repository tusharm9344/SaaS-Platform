import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

function ProtectedRoute() {
  const { loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#080b12] text-white">
        Loading RuntimeRCA...
      </div>
    )
  }

  return localStorage.getItem('access_token')
    ? <Outlet />
    : <Navigate to="/login" replace />
}

export default ProtectedRoute