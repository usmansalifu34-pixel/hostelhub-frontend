import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../AuthContext.jsx'
import { ErrorMessage, Loading } from './Status.jsx'

// Wraps the dashboard pages: only verified vendors get through.
export default function VendorRoute() {
  const { user, loading, error, loadUser } = useAuth()
  const location = useLocation()

  if (loading) return <Loading />
  // Token is still there but the profile didn't load, e.g. bad network.
  if (!user && error) return <ErrorMessage message={error} onRetry={() => loadUser().catch(() => {})} />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (user.role !== 'vendor') return <Navigate to="/" replace />
  if (user.status !== 'verified') return <Navigate to="/verify" replace />
  return <Outlet />
}
