import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

function ProtectedRoute({ requireOrganization = true }) {
  const { loading, organization } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#080b12] text-white">
        Loading RuntimeRCA...
      </div>
    )
  }

  if (!localStorage.getItem('access_token')) {
    return <Navigate to="/login" replace />
  }

  if (requireOrganization && !organization) {
    return <Navigate to="/create-organization" replace />
  }

  if (!requireOrganization && organization) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

export default ProtectedRoute