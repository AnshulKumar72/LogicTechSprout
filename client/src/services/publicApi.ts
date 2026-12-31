import axios, { type InternalAxiosRequestConfig } from 'axios'

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim()

export const api = axios.create({
  baseURL:
    import.meta.env.DEV
      ? (configuredApiUrl ?? 'http://localhost:4000/api/v1')
      : '/api/v1',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  timeout: 60_000,
})

let refreshPromise: Promise<boolean> | null = null

api.interceptors.response.use(undefined, async (error: unknown) => {
  if (!axios.isAxiosError(error)) return Promise.reject(error)
  const request = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined
  const url = request?.url ?? ''
  const isAuthRequest = [
    '/auth/login',
    '/auth/register',
    '/auth/google',
    '/auth/refresh',
    '/auth/verify-email',
    '/auth/forgot-password',
    '/auth/reset-password',
  ].some((path) => url.endsWith(path))

  if (error.response?.status !== 401 || !request || request._retry || isAuthRequest) {
    return Promise.reject(error)
  }
  request._retry = true

  if (!refreshPromise) {
    refreshPromise = axios
      .post<ApiResponse<{ user: AuthUser }>>(
        `${api.defaults.baseURL}/auth/refresh`,
        {},
        { withCredentials: true, timeout: 60_000 },
      )
      .then(() => true)
      .catch(() => {
        window.dispatchEvent(new Event('techsprout:auth-expired'))
        return false
      })
      .finally(() => {
        refreshPromise = null
      })
  }

  const refreshed = await refreshPromise
  if (!refreshed) return Promise.reject(error)
  return api(request)
})

export type AuthUser = {
  id: string
  name: string
  email: string
  role: 'SuperAdmin' | 'Admin' | 'Educator' | 'Recruiter' | 'Student'
  status: 'Active' | 'Inactive' | 'Banned'
  avatar?: string
  phone?: string
  bio?: string
  skills: string[]
  resumeUrl?: string
  emailVerified: boolean
  dateOfBirth?: string
  gender?: 'Female' | 'Male' | 'Non-binary' | 'Prefer not to say'
  collegeName?: string
  degree?: string
  specialization?: string
  educationYear?: string
  currentSemester?: string
  preferredInternshipDomain?: string
  experienceLevel?: 'Fresher' | 'Experienced'
  linkedInUrl?: string
  githubUrl?: string
  portfolioUrl?: string
  currentCity?: string
  state?: string
  profileCompleted: boolean
  internshipApplicationEligible: boolean
  profileCompletionPercentage: number
  createdAt?: string
  lastLogin?: string
}

export type ApiResponse<T> = {
  success: boolean
  data: T
  message: string
  meta?: { page: number; limit: number; total: number; pages: number }
}

export type PageData<T> = ApiResponse<T[]> & {
  meta: { page: number; limit: number; total: number; pages: number }
}

export type Listing = {
  _id: string
  title: string
  company?: string
  description: string
  category?: string
  skills?: string[]
  eligibility?: string[]
  responsibilities?: string[]
  duration?: string
  startDate?: string
  endDate?: string
  mode?: string
  compensationType?: 'Paid' | 'Unpaid'
  stipend?: string
  openings?: number
  deadline?: string
  location?: string
  type?: string
  salary?: string
  department?: string
  requirements?: string[]
  status?: string
  postedAt?: string
}

export type Course = {
  _id: string
  title: string
  description: string
  category: string
  level: string
  price: number
  rating: number
  studentsCount: number
  thumbnail?: string
  instructor: string | { name: string; avatar?: string; bio?: string }
  modules: { title: string; lessons: { title: string; videoUrl: string; duration: string }[] }[]
}

export type TechEvent = {
  _id: string
  title: string
  type: string
  description: string
  date: string
  time: string
  mode: string
  venue?: string
  link?: string
  capacity: number
}

export async function fetchPage<T>(path: string, params: Record<string, unknown> = {}) {
  const response = await api.get<PageData<T>>(path, { params })
  return response.data
}

export async function fetchRecord<T>(path: string) {
  const response = await api.get<ApiResponse<T>>(path)
  return response.data.data
}

export async function fetchData<T>(path: string) {
  const response = await api.get<ApiResponse<T>>(path)
  return response.data.data
}

export async function fetchQueryData<T>(path: string, params: Record<string, unknown> = {}) {
  const response = await api.get<ApiResponse<T>>(path, { params })
  return response.data.data
}

export async function submitData<T>(path: string, body: unknown) {
  const response = await api.post<ApiResponse<T>>(path, body)
  return response.data
}

export async function updateData<T>(path: string, body: unknown) {
  const response = await api.patch<ApiResponse<T>>(path, body)
  return response.data
}

export async function putData<T>(path: string, body: unknown) {
  const response = await api.put<ApiResponse<T>>(path, body)
  return response.data.data
}

export async function deleteData<T = null>(path: string) {
  const response = await api.delete<ApiResponse<T>>(path)
  return response.data
}

export async function uploadFile(fieldName: 'resume' | 'image', file: File) {
  const formData = new FormData()
  formData.append(fieldName, file)
  const response = await api.post<ApiResponse<{ url: string; filename: string; user?: AuthUser }>>(
    '/uploads',
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  )
  return response.data.data
}

export function getApiError(error: unknown) {
  if (
    axios.isAxiosError<{
      message?: string
      errors?: {
        fieldErrors?: Record<string, string[] | undefined>
        formErrors?: string[]
      }
    }>(error)
  ) {
    const fieldError = Object.entries(error.response?.data.errors?.fieldErrors ?? {}).find(
      ([, messages]) => messages?.length,
    )
    if (fieldError) return `${fieldError[0]}: ${fieldError[1]?.[0]}`
    const formError = error.response?.data.errors?.formErrors?.[0]
    return formError ?? error.response?.data.message ?? error.message
  }
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

export function getAssetUrl(path?: string) {
  const assetPath = path?.trim()
  if (!assetPath) return undefined

  const resumeUrl = getResumeUrl(assetPath)
  if (resumeUrl && /\.pdf(?:$|[?#])/i.test(resumeUrl)) return resumeUrl

  try {
    const apiUrl = new URL(api.defaults.baseURL)
    if (/^\/?uploads\//.test(assetPath)) {
      return new URL(`/${assetPath.replace(/^\/+/, '')}`, apiUrl.origin).toString()
    }

    const assetUrl = new URL(assetPath, apiUrl)
    if (
      assetUrl.pathname.startsWith('/uploads/') &&
      ['localhost', '127.0.0.1', '[::1]'].includes(assetUrl.hostname)
    ) {
      return new URL(
        `${assetUrl.pathname}${assetUrl.search}${assetUrl.hash}`,
        apiUrl.origin,
      ).toString()
    }
    return assetUrl.toString()
  } catch {
    return assetPath
  }
}

export function getResumeUrl(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) return undefined
  const resumePath = value.trim()
  const privatePath = /^\/uploads\/([a-zA-Z0-9._-]+\.pdf)$/i
  const directMatch = resumePath.match(privatePath)
  const apiUrl = new URL(api.defaults.baseURL)
  const privateUrl = (filename: string) =>
    `${api.defaults.baseURL.replace(/\/+$/, '')}/uploads/${encodeURIComponent(filename)}`

  if (directMatch) return privateUrl(directMatch[1])

  try {
    const url = new URL(resumePath, apiUrl)
    if (!['http:', 'https:'].includes(url.protocol)) return undefined

    const fileMatch = url.pathname.match(privatePath)
    const isLocalHost = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if (fileMatch && (url.origin === apiUrl.origin || isLocalHost)) {
      return privateUrl(fileMatch[1])
    }

    return url.toString()
  } catch {
    return undefined
  }
}

export async function loadSession() {
  const response = await api.get<ApiResponse<{ user: AuthUser }>>('/auth/me')
  return response.data.data.user
}
