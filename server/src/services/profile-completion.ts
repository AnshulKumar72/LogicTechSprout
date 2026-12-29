import type { UserDocument } from '../models/user.model.js'

function isNonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isHttpUrl(value: unknown): boolean {
  if (!isNonEmpty(value)) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

function hasResume(value: unknown): boolean {
  return isNonEmpty(value) && /^\/uploads\/[a-zA-Z0-9._-]+$/.test(value)
}

function hasValidPhone(value: unknown): boolean {
  return isNonEmpty(value) && /^\+?[1-9]\d{7,14}$/.test(value.trim().replace(/[\s()-]/g, ''))
}

export function getProfileCompletion(user: {
  name?: string
  email?: string
  emailVerified?: boolean
  phone?: string
  dateOfBirth?: Date
  collegeName?: string
  degree?: string
  specialization?: string
  educationYear?: string
  skills?: string[]
  preferredInternshipDomain?: string
  experienceLevel?: string
  linkedInUrl?: string
  githubUrl?: string
  currentCity?: string
  state?: string
  resumeUrl?: string
}) {
  const dateOfBirth = user.dateOfBirth
  const validDateOfBirth =
    dateOfBirth instanceof Date &&
    !Number.isNaN(dateOfBirth.getTime()) &&
    dateOfBirth.getTime() <= Date.now()
  const requiredFields = [
    isNonEmpty(user.name),
    isNonEmpty(user.email) && user.emailVerified !== false,
    hasValidPhone(user.phone),
    validDateOfBirth,
    isNonEmpty(user.collegeName),
    isNonEmpty(user.degree),
    isNonEmpty(user.specialization),
    isNonEmpty(user.educationYear),
    Array.isArray(user.skills) && user.skills.some(isNonEmpty),
    isNonEmpty(user.preferredInternshipDomain),
    user.experienceLevel === 'Fresher' || user.experienceLevel === 'Experienced',
    isHttpUrl(user.linkedInUrl),
    isHttpUrl(user.githubUrl),
    isNonEmpty(user.currentCity),
    isNonEmpty(user.state),
    hasResume(user.resumeUrl),
  ]
  const profileCompletionPercentage = Math.round(
    (requiredFields.filter(Boolean).length / requiredFields.length) * 100,
  )
  const internshipApplicationEligible =
    profileCompletionPercentage > 85 && user.emailVerified !== false
  return {
    profileCompleted: profileCompletionPercentage === 100,
    internshipApplicationEligible,
    profileCompletionPercentage,
  }
}

export function serializeUser(user: UserDocument) {
  const fallbackName =
    user.email
      .split('@')[0]
      ?.replace(/[._+-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || 'TechSprout User'
  return {
    id: user.id,
    name: user.name?.trim() || fallbackName,
    email: user.email,
    role: user.role,
    status: user.status,
    avatar: user.avatar,
    phone: user.phone,
    bio: user.bio,
    skills: user.skills,
    resumeUrl: user.resumeUrl,
    emailVerified: user.emailVerified !== false,
    dateOfBirth: user.dateOfBirth ?? undefined,
    gender: user.gender ?? undefined,
    collegeName: user.collegeName,
    degree: user.degree,
    specialization: user.specialization,
    educationYear: user.educationYear,
    currentSemester: user.currentSemester,
    preferredInternshipDomain: user.preferredInternshipDomain,
    experienceLevel: user.experienceLevel ?? undefined,
    linkedInUrl: user.linkedInUrl,
    githubUrl: user.githubUrl,
    portfolioUrl: user.portfolioUrl,
    currentCity: user.currentCity,
    state: user.state,
    ...getProfileCompletion(user),
    createdAt: user.createdAt,
    lastLogin: user.lastLogin,
  }
}
