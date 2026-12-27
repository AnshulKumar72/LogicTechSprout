import type { AuthUser } from '../services/publicApi'

export function getDashboardPath(role: AuthUser['role']) {
  if (role === 'Student') return '/student'
  if (role === 'Educator') return '/educator'
  if (role === 'Recruiter') return '/recruiter'
  return '/admin'
}
