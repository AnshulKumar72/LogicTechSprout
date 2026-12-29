export type UserRole = 'SuperAdmin' | 'Admin' | 'Educator' | 'Recruiter' | 'Student'

export interface AuthClaims {
  userId: string
  email: string
  role: UserRole
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthClaims
      requestId?: string
    }
  }
}

export {}
