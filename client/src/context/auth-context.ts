import { createContext } from 'react'
import type { AuthUser } from '../services/publicApi'

export type AccountPortal = 'Student' | 'Educator' | 'Recruiter'

export type RegistrationRequest = {
  name: string
  email: string
  password: string
  role: AccountPortal
  expertise?: string
  experience?: string
  demoUrl?: string
  company?: string
  website?: string
  message?: string
}

export type GoogleAuthOptions = {
  intent: 'login' | 'register'
  portal?: AccountPortal
  expertise?: string
  experience?: string
  demoUrl?: string
  company?: string
  website?: string
  message?: string
}

export type GoogleAuthData = {
  user?: AuthUser
  requiresApproval?: boolean
  role?: AccountPortal
}

export type GoogleAuthResponse = {
  data: GoogleAuthData
  message: string
}

export type AuthContextValue = {
  user: AuthUser | null
  loading: boolean
  login: (credentials: {
    email: string
    password: string
    rememberMe?: boolean
    portal?: AccountPortal
  }) => Promise<AuthUser>
  register: (registration: RegistrationRequest) => Promise<{
    user?: AuthUser
    requiresApproval: boolean
    verificationEmailSent?: boolean
  }>
  googleLogin: (credential: string, options: GoogleAuthOptions) => Promise<GoogleAuthResponse>
  logout: () => Promise<void>
  updateUser: (user: AuthUser) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
