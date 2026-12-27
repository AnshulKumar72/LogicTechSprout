import type { RequestHandler } from 'express'
import { isValidObjectId } from 'mongoose'
import { Attempt } from '../models/assessment.model.js'
import { SystemSetting } from '../models/system.model.js'

export const navigationKeys = [
  'publicHome',
  'publicAbout',
  'publicInternships',
  'publicJobs',
  'publicCourses',
  'publicEvents',
  'publicEducator',
  'publicServices',
  'publicContact',
  'adminDashboard',
  'adminEducatorRequests',
  'adminUsers',
  'adminInternships',
  'adminCourses',
  'adminEvents',
  'adminJobs',
  'adminQuizzes',
  'adminTests',
  'adminCertificates',
  'adminReports',
  'adminApplications',
  'adminInternshipTasks',
  'adminInternshipSubmissions',
  'adminInternshipEvaluations',
  'adminNotificationDeliveries',
  'studentDashboard',
  'studentInternships',
  'studentOfferLetters',
  'studentTasks',
  'studentEvaluations',
  'studentCourses',
  'studentEvents',
  'studentQuizzes',
  'studentTests',
  'studentApplications',
  'studentCertificates',
  'studentProfile',
  'educatorDashboard',
  'educatorCourses',
  'educatorWorkshops',
  'educatorQuizzes',
  'educatorStudents',
  'educatorEarnings',
] as const

export type NavigationKey = (typeof navigationKeys)[number]

export const navigationDefaults: Record<NavigationKey, boolean> = {
  publicHome: true,
  publicAbout: true,
  publicInternships: true,
  publicJobs: true,
  publicCourses: true,
  publicEvents: true,
  publicEducator: true,
  publicServices: true,
  publicContact: true,
  adminDashboard: true,
  adminEducatorRequests: true,
  adminUsers: true,
  adminInternships: true,
  adminCourses: true,
  adminEvents: true,
  adminJobs: true,
  adminQuizzes: true,
  adminTests: true,
  adminCertificates: true,
  adminReports: true,
  adminApplications: true,
  adminInternshipTasks: true,
  adminInternshipSubmissions: true,
  adminInternshipEvaluations: true,
  adminNotificationDeliveries: true,
  studentDashboard: true,
  studentInternships: true,
  studentOfferLetters: true,
  studentTasks: true,
  studentEvaluations: true,
  studentCourses: true,
  studentEvents: true,
  studentQuizzes: true,
  studentTests: true,
  studentApplications: true,
  studentCertificates: true,
  studentProfile: true,
  educatorDashboard: true,
  educatorCourses: true,
  educatorWorkshops: true,
  educatorQuizzes: true,
  educatorStudents: true,
  educatorEarnings: true,
}

export function normalizeNavigationSettings(value: unknown): Record<NavigationKey, boolean> {
  const stored = typeof value === 'object' && value !== null ? value : {}
  return Object.fromEntries(
    navigationKeys.map((key) => [key, (stored as Record<string, unknown>)[key] !== false]),
  ) as Record<NavigationKey, boolean>
}

export async function getNavigationSettings() {
  const setting = await SystemSetting.findOne({ key: 'navigation' }).lean()
  return normalizeNavigationSettings(setting?.value)
}

export function requireNavigation(key: NavigationKey): RequestHandler {
  return async (_request, response, next) => {
    const settings = await getNavigationSettings()
    if (!settings[key]) {
      response
        .status(403)
        .json({ success: false, data: null, message: 'This section is currently disabled.' })
      return
    }
    next()
  }
}

export function requireAnyNavigation(keys: NavigationKey[]): RequestHandler {
  return async (_request, response, next) => {
    const settings = await getNavigationSettings()
    if (!keys.some((key) => settings[key])) {
      response
        .status(403)
        .json({ success: false, data: null, message: 'This section is currently disabled.' })
      return
    }
    next()
  }
}

export const requireApplicationNavigation: RequestHandler = (request, response, next) => {
  const feature: NavigationKey =
    request.body?.targetType === 'job' ? 'publicJobs' : 'publicInternships'
  return requireNavigation(feature)(request, response, next)
}

export const requireStudentApplicationsNavigation: RequestHandler = (request, response, next) => {
  const feature: NavigationKey =
    request.query.targetType === 'internship' ? 'studentInternships' : 'studentApplications'
  return requireNavigation(feature)(request, response, next)
}

export const requireAssessmentNavigation: RequestHandler = (request, response, next) => {
  const feature: NavigationKey | undefined =
    request.body?.targetType === 'Quiz'
      ? 'studentQuizzes'
      : request.body?.targetType === 'AssessmentTest'
        ? 'studentTests'
        : undefined
  if (!feature) {
    next()
    return
  }
  return requireNavigation(feature)(request, response, next)
}

export const requireAttemptNavigation: RequestHandler = async (request, response, next) => {
  const id = request.params.id
  const attemptId = Array.isArray(id) ? id[0] : id
  if (!attemptId || !isValidObjectId(attemptId)) {
    next()
    return
  }
  const attempt = await Attempt.findById(attemptId).select('targetType').lean()
  if (!attempt) {
    next()
    return
  }
  const feature: NavigationKey = attempt.targetType === 'Quiz' ? 'studentQuizzes' : 'studentTests'
  return requireNavigation(feature)(request, response, next)
}

export const requireNotificationsEnabled: RequestHandler = async (_request, response, next) => {
  const setting = await SystemSetting.findOne({ key: 'notifications' }).lean()
  if (setting?.value === false) {
    response
      .status(403)
      .json({ success: false, data: null, message: 'Notifications are currently disabled.' })
    return
  }
  next()
}

const adminResourceNavigation: Record<string, NavigationKey> = {
  internships: 'adminInternships',
  jobs: 'adminJobs',
  courses: 'adminCourses',
  events: 'adminEvents',
  tests: 'adminTests',
  quizzes: 'adminQuizzes',
  certificates: 'adminCertificates',
}

export const requireAdminResourceNavigation: RequestHandler = (request, response, next) => {
  const resource = request.params.resource
  const feature =
    adminResourceNavigation[typeof resource === 'string' ? resource : (resource?.[0] ?? '')]
  if (!feature) {
    next()
    return
  }
  return requireNavigation(feature)(request, response, next)
}
