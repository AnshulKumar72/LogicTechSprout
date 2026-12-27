import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  AuthContext,
  type AccountPortal,
  type GoogleAuthData,
  type GoogleAuthOptions,
  type RegistrationRequest,
} from './auth-context'
import type { AuthUser } from '../services/publicApi'
import { api, loadSession } from '../services/publicApi'
import type { ApiResponse } from '../services/publicApi'

type RegistrationResult = {
  user?: AuthUser
  requiresApproval: boolean
  verificationEmailSent?: boolean
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    window.localStorage.removeItem('techsprout.accessToken')
    const handleExpiredSession = () => {
      setUser(null)
      setLoading(false)
    }
    window.addEventListener('techsprout:auth-expired', handleExpiredSession)
    const restoreSession = async () => {
      try {
        const currentUser = await loadSession()
        if (active) {
          setUser(currentUser)
        }
      } catch {
        if (active) setUser(null)
      } finally {
        if (active) setLoading(false)
      }
    }

    void restoreSession()
    return () => {
      active = false
      window.removeEventListener('techsprout:auth-expired', handleExpiredSession)
    }
  }, [])

  const login = useCallback(
    async (credentials: {
      email: string
      password: string
      rememberMe?: boolean
      portal?: AccountPortal
    }) => {
      const response = await api.post<ApiResponse<{ user: AuthUser }>>('/auth/login', credentials)
      setUser(response.data.data.user)
      return response.data.data.user
    },
    [],
  )

  const register = useCallback(
    async (registration: RegistrationRequest): Promise<RegistrationResult> => {
      const response = await api.post<ApiResponse<RegistrationResult>>(
        '/auth/register',
        registration,
      )
      if (response.data.data.user) setUser(response.data.data.user)
      return response.data.data
    },
    [],
  )

  const googleLogin = useCallback(async (credential: string, options: GoogleAuthOptions) => {
    const response = await api.post<ApiResponse<GoogleAuthData>>('/auth/google', {
      credential,
      ...options,
    })
    if (response.data.data.user) setUser(response.data.data.user)
    return { data: response.data.data, message: response.data.message }
  }, [])

  const logout = useCallback(async () => {
    try {
      if (user) await api.post('/auth/logout')
    } finally {
      setUser(null)
    }
  }, [user])

  const value = useMemo(
    () => ({ user, loading, login, register, googleLogin, logout, updateUser: setUser }),
    [user, loading, login, register, googleLogin, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
