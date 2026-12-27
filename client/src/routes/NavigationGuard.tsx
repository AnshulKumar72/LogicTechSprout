import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Navigate } from 'react-router-dom'
import { fetchData, getApiError } from '../services/publicApi'
import type { NavigationKey, NavigationSettings } from '../lib/navigation'

export function NavigationGuard({
  feature,
  children,
}: {
  feature: NavigationKey | NavigationKey[]
  children: ReactNode
}) {
  const query = useQuery({
    queryKey: ['public-settings', 'navigation-v1'],
    queryFn: () => fetchData<{ navigation: NavigationSettings }>('/public/settings'),
  })

  if (query.isPending) {
    return (
      <main
        className="grid min-h-screen place-items-center p-6 text-sm text-brand-muted"
        role="status"
      >
        Checking section availability…
      </main>
    )
  }
  if (query.isError) {
    return (
      <main className="grid min-h-screen place-items-center p-6 text-center" role="alert">
        <div>
          <p className="text-sm text-brand-danger">{getApiError(query.error)}</p>
          <button
            className="mt-3 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white"
            onClick={() => void query.refetch()}
            type="button"
          >
            Retry
          </button>
        </div>
      </main>
    )
  }

  const features = Array.isArray(feature) ? feature : [feature]
  const enabled = features.some((key) => query.data.navigation?.[key] !== false)
  return enabled ? children : <Navigate replace to="/403" />
}
