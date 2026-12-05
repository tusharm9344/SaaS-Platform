import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'

import { useEffect } from 'react'

import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'

import Login from './pages/Login'
import Register from './pages/Register'
import CreateOrganization from './pages/CreateOrganization'

import Dashboard from './pages/Dashboard'
import Applications from './pages/Applications'
import Services from './pages/Services'
import Containers from './pages/Containers'
import Incidents from './pages/Incidents'
import IncidentDetail from './pages/IncidentDetail'
import Settings from './pages/Settings'

const WAKE_URL =
  'https://7aog546qkrnqyullar4z2jbkxm0syor.lambda-url.ap-south-1.on.aws/'

function App() {
  useEffect(() => {
    const heartbeat = () => {
      if (document.visibilityState === 'visible') {
        fetch(WAKE_URL + '?heartbeat=1', {
          method: 'POST',
          keepalive: true,
        }).catch(() => {})
      }
    }

    heartbeat()

    const interval = setInterval(heartbeat, 30000)

    document.addEventListener('visibilitychange', heartbeat)

    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', heartbeat)
    }
  }, [])

  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route element={<ProtectedRoute requireOrganization={false} />}>
            <Route
              path="/create-organization"
              element={<CreateOrganization />}
            />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/applications" element={<Applications />} />
            <Route path="/services" element={<Services />} />
            <Route path="/containers" element={<Containers />} />
            <Route path="/incidents" element={<Incidents />} />
            <Route
              path="/incidents/:incidentId"
              element={<IncidentDetail />}
            />
            <Route path="/settings" element={<Settings />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App