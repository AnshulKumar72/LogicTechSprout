import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Skeleton } from '../components/ui'
import { useAuth } from '../context/useAuth'
import type { AuthUser } from '../services/publicApi'

export function ProtectedRoute({ roles }: { roles: AuthUser['role'][] }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-brand-lavender p-6">
        <div aria-label="Restoring your session" className="w-full max-w-sm space-y-3">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-28 w-full" />
        </div>
      </main>
    )
  }
  if (!user) return <Navigate replace state={{ from: location }} to="/login" />
  if (!roles.includes(user.role)) return <Navigate replace to="/403" />
  return <Outlet />
}
