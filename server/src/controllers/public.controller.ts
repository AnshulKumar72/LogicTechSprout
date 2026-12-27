import type { Request, RequestHandler } from 'express'
import { isValidObjectId, type SortOrder } from 'mongoose'
import { z } from 'zod'
import { normalizeNavigationSettings } from '../config/navigation.js'
import {
  Application,
  Course,
  ContactMessage,
  EducatorRequest,
  Enrollment,
  EventRegistration,
  Internship,
  Job,
  ServiceInquiry,
  SystemSetting,
  TechEvent,
  User,
} from '../models/index.js'
import { sendPlatformNotificationEmail } from '../services/mailer.js'
import { authPortalSettingKeys } from '../services/auth-portal-settings.js'
import { getProfileCompletion } from '../services/profile-completion.js'
import { createReliableNotification } from '../services/reliable-notifications.js'

const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(9),
  search: z.string().trim().max(100).default(''),
  category: z.string().trim().max(80).optional(),
  mode: z.enum(['Remote', 'Hybrid', 'On-site']).optional(),
  type: z.enum(['Live Workshop', 'Webinar', 'Hackathon']).optional(),
  jobType: z.enum(['Full Time', 'Part Time']).optional(),
  salaryBand: z.enum(['below10', '10plus']).optional(),
  sortBy: z.enum(['title', 'createdAt', 'date', 'postedAt', 'price', 'rating']).optional(),
  order: z.enum(['asc', 'desc']).optional(),
})

const httpUrlSchema = z.string().url().max(2048).refine(
  (value) => /^https?:\/\//i.test(value),
  'URL must use HTTP or HTTPS.',
)

const applicationSchema = z.object({
  targetType: z.enum(['internship', 'job']),
  targetId: z.string().refine(isValidObjectId, 'Choose a valid listing.'),
  resumeUrl: httpUrlSchema.optional().or(z.literal('')),
  coverLetter: z.string().trim().max(5000).optional(),
  whyInterested: z.string().trim().max(4000).optional(),
  relevantProjects: z.string().trim().max(4000).optional(),
}).strict().superRefine((body, context) => {
  if (body.targetType === 'internship' && !body.whyInterested?.trim()) {
    context.addIssue({
      code: 'custom',
      path: ['whyInterested'],
      message: 'Tell us why you want to join this internship.',
    })
  }
})

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(10).max(5000),
})

const inquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  service: z.enum(['Web Development', 'App Development', 'UI/UX Design', 'Custom Software']),
  budget: z.string().trim().max(80).optional(),
  details: z.string().trim().min(10).max(5000),
})

const educatorRequestSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  expertise: z.string().trim().min(2).max(160),
  experience: z.string().trim().max(500).optional(),
  message: z.string().trim().min(10).max(5000),
  demoUrl: httpUrlSchema.optional().or(z.literal('')),
  resumeUrl: httpUrlSchema.optional().or(z.literal('')),
})

function escapedSearch(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function utcDayStart(value = new Date()) {
  const date = new Date(value)
  date.setUTCHours(0, 0, 0, 0)
  return date
}

function searchFilter(query: string, fields: string[]) {
  if (!query) return {}
  const expression = new RegExp(escapedSearch(query), 'i')
  return { $or: fields.map((field) => ({ [field]: expression })) }
}

function getSort(
  query: z.infer<typeof pageQuerySchema>,
  fallback: string,
): Record<string, SortOrder> {
  const sortBy = query.sortBy ?? fallback
  const defaultOrder = query.sortBy ? 'asc' : fallback === 'date' ? 'asc' : 'desc'
  const direction: SortOrder = (query.order ?? defaultOrder) === 'desc' ? -1 : 1
  return { [sortBy]: direction }
}

function sendPage(
  response: Parameters<RequestHandler>[1],
  data: unknown[],
  total: number,
  page: number,
  limit: number,
) {
  response.json({
    success: true,
    data,
    message: 'Records loaded.',
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  })
}

async function moduleEnabled(key: 'jobsModule' | 'eventsModule') {
  const setting = await SystemSetting.findOne({ key }).lean()
  return setting?.value !== false
}

async function contactEmail() {
  const setting = await SystemSetting.findOne({ key: 'contactEmail' }).lean()
  return typeof setting?.value === 'string' ? setting.value : 'hello@techsprout.in'
}

function parsePageQuery(request: Request) {
  return pageQuerySchema.parse(request.query)
}

function notFound(response: Parameters<RequestHandler>[1], message: string) {
  response.status(404).json({ success: false, data: null, message })
}

export const getPublicSettings: RequestHandler = async (_request, response) => {
  const settings = await SystemSetting.find({
    key: {
      $in: [
        'allowRegistrations',
        ...Object.values(authPortalSettingKeys),
        'jobsModule',
        'eventsModule',
        'notifications',
        'maintenanceMode',
        'siteName',
        'contactEmail',
        'navigation',
      ],
    },
  }).lean()
  const values = Object.fromEntries(settings.map(({ key, value }) => [key, value]))
  response.json({
    success: true,
    data: {
      allowRegistrations: values.allowRegistrations !== false,
      studentPortalEnabled: values[authPortalSettingKeys.Student] !== false,
      educatorPortalEnabled: values[authPortalSettingKeys.Educator] !== false,
      recruiterPortalEnabled: values[authPortalSettingKeys.Recruiter] !== false,
      jobsModule: values.jobsModule !== false,
      eventsModule: values.eventsModule !== false,
      notifications: values.notifications !== false,
      maintenanceMode: values.maintenanceMode === true,
      siteName: typeof values.siteName === 'string' ? values.siteName : 'TechSprout',
      contactEmail:
        typeof values.contactEmail === 'string' ? values.contactEmail : 'hello@techsprout.in',
      navigation: normalizeNavigationSettings(values.navigation),
    },
    message: 'Public settings loaded.',
  })
}

export const getPublicStats: RequestHandler = async (_request, response) => {
  const [students, internships, events, jobCompanies, internshipCompanies] = await Promise.all([
    User.countDocuments({ role: 'Student', status: 'Active' }),
    Internship.countDocuments({ status: 'Active' }),
    TechEvent.countDocuments({ status: { $in: ['Open', 'Upcoming'] } }),
    Job.distinct('company', { status: 'Active' }),
    Internship.distinct('company', { status: 'Active' }),
  ])
  const companies = new Set(
    [...jobCompanies, ...internshipCompanies]
      .filter((company): company is string => typeof company === 'string')
      .map((company) => company.trim().replace(/\s+/g, ' ').toLowerCase())
      .filter(Boolean),
  ).size
  response.json({
    success: true,
    data: { students, internships, events, companies },
    message: 'Platform statistics loaded.',
  })
}

export const listInternships: RequestHandler = async (request, response) => {
  const query = parsePageQuery(request)
  const filter = {
    status: 'Active' as const,
    deadline: { $gte: utcDayStart() },
    ...(query.category ? { category: query.category } : {}),
    ...(query.mode ? { mode: query.mode } : {}),
    ...searchFilter(query.search, ['title', 'company', 'description', 'category']),
  }
  const [data, total] = await Promise.all([
    Internship.find(filter)
      .sort(getSort(query, 'createdAt'))
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    Internship.countDocuments(filter),
  ])
  sendPage(response, data, total, query.page, query.limit)
}

export const getInternship: RequestHandler = async (request, response) => {
  if (!isValidObjectId(request.params.id)) {
    notFound(response, 'Internship not found.')
    return
  }
  const data = await Internship.findOne({
    _id: request.params.id,
    status: 'Active',
    deadline: { $gte: utcDayStart() },
  }).lean()
  if (!data) {
    notFound(response, 'Internship not found.')
    return
  }
  response.json({ success: true, data, message: 'Internship loaded.' })
}

export const listJobs: RequestHandler = async (request, response) => {
  if (!(await moduleEnabled('jobsModule'))) {
    response
      .status(404)
      .json({ success: false, data: null, message: 'The jobs module is disabled.' })
    return
  }
  const query = parsePageQuery(request)
  const filter = {
    status: 'Active' as const,
    ...(query.mode ? { mode: query.mode } : {}),
    ...(query.jobType ? { type: query.jobType } : {}),
    ...(query.salaryBand
      ? {
          salary: {
            $regex:
              query.salaryBand === 'below10'
                ? '(?:^|[^0-9])[1-9](?:\\.[0-9]+)?\\s*(?:-|LPA)'
                : '(?:^|[^0-9])(?:1[0-9]|[2-9][0-9])\\s*(?:-|LPA)',
            $options: 'i',
          },
        }
      : {}),
    ...searchFilter(query.search, ['title', 'company', 'department', 'location', 'description']),
  }
  const [data, total] = await Promise.all([
    Job.find(filter)
      .sort(getSort(query, 'postedAt'))
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    Job.countDocuments(filter),
  ])
  sendPage(response, data, total, query.page, query.limit)
}

export const getJob: RequestHandler = async (request, response) => {
  if (!(await moduleEnabled('jobsModule'))) {
    response
      .status(404)
      .json({ success: false, data: null, message: 'The jobs module is disabled.' })
    return
  }
  if (!isValidObjectId(request.params.id)) {
    notFound(response, 'Job not found.')
    return
  }
  const data = await Job.findOne({ _id: request.params.id, status: 'Active' }).lean()
  if (!data) {
    notFound(response, 'Job not found.')
    return
  }
  response.json({ success: true, data, message: 'Job loaded.' })
}

export const listCourses: RequestHandler = async (request, response) => {
  const query = parsePageQuery(request)
  const filter = {
    status: 'Active' as const,
    ...(query.category ? { category: query.category } : {}),
    ...searchFilter(query.search, ['title', 'description', 'category']),
  }
  const [data, total] = await Promise.all([
    Course.find(filter)
      .select('-modules.lessons.videoUrl')
      .populate('instructor', 'name avatar')
      .sort(getSort(query, 'createdAt'))
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    Course.countDocuments(filter),
  ])
  sendPage(response, data, total, query.page, query.limit)
}

export const getCourse: RequestHandler = async (request, response) => {
  if (!isValidObjectId(request.params.id)) {
    notFound(response, 'Course not found.')
    return
  }
  const data = await Course.findOne({ _id: request.params.id, status: 'Active' })
    .populate('instructor', 'name avatar bio')
    .lean()
  if (!data) {
    notFound(response, 'Course not found.')
    return
  }
  response.json({ success: true, data, message: 'Course loaded.' })
}

export const listEvents: RequestHandler = async (request, response) => {
  if (!(await moduleEnabled('eventsModule'))) {
    response
      .status(404)
      .json({ success: false, data: null, message: 'The events module is disabled.' })
    return
  }
  const query = parsePageQuery(request)
  const filter = {
    status: { $in: ['Open', 'Upcoming'] as const },
    ...(query.type ? { type: query.type } : {}),
    ...searchFilter(query.search, ['title', 'description', 'type']),
  }
  const [data, total] = await Promise.all([
    TechEvent.find(filter)
      .sort(getSort(query, 'date'))
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    TechEvent.countDocuments(filter),
  ])
  sendPage(response, data, total, query.page, query.limit)
}

export const getEvent: RequestHandler = async (request, response) => {
  if (!(await moduleEnabled('eventsModule'))) {
    response
      .status(404)
      .json({ success: false, data: null, message: 'The events module is disabled.' })
    return
  }
  if (!isValidObjectId(request.params.id)) {
    notFound(response, 'Event not found.')
    return
  }
  const data = await TechEvent.findOne({
    _id: request.params.id,
    status: { $in: ['Open', 'Upcoming'] },
  }).lean()
  if (!data) {
    notFound(response, 'Event not found.')
    return
  }
  response.json({ success: true, data, message: 'Event loaded.' })
}

export const applyToListing: RequestHandler = async (request, response) => {
  const body = applicationSchema.parse(request.body)
  if (body.targetType === 'job' && !(await moduleEnabled('jobsModule'))) {
    response
      .status(404)
      .json({ success: false, data: null, message: 'The jobs module is disabled.' })
    return
  }
  const existing = await Application.findOne({
    user: request.auth!.userId,
    targetType: body.targetType,
    target: body.targetId,
  })
  if (existing) {
    response.json({
      success: true,
      data: existing,
      message:
        existing.status === 'Withdrawn'
          ? 'You have already applied for this opportunity and cannot apply again.'
          : 'You have already applied for this opportunity.',
    })
    return
  }
  const target =
    body.targetType === 'internship'
      ? await Internship.findOne({
          _id: body.targetId,
          status: 'Active',
          deadline: { $gte: utcDayStart() },
        }).select('_id title company')
      : await Job.findOne({ _id: body.targetId, status: 'Active' }).select('_id title company')
  if (!target) {
    notFound(response, 'This listing is no longer available.')
    return
  }
  let applicationResumeUrl = body.resumeUrl || undefined
  let applicantSnapshot:
    | {
        name: string
        email: string
        phone?: string
        collegeName?: string
        degree?: string
        graduationYear?: string
        skills: string[]
        resumeUrl?: string
        githubUrl?: string
        linkedInUrl?: string
        portfolioUrl?: string
      }
    | undefined
  if (body.targetType === 'internship') {
    const user = await User.findById(request.auth!.userId)
    if (!user) {
      response.status(401).json({
        success: false,
        data: null,
        message: 'Your account is unavailable. Please sign in again.',
      })
      return
    }
    const completion = getProfileCompletion(user)
    user.profileCompleted = completion.profileCompleted
    user.profileCompletionPercentage = completion.profileCompletionPercentage
    await user.save()
    if (!completion.internshipApplicationEligible) {
      response.status(403).json({
        success: false,
        code: 'PROFILE_INCOMPLETE',
        data: completion,
        message: 'Your profile must be more than 85% complete and your email verified to apply.',
      })
      return
    }
    applicationResumeUrl = user.resumeUrl
    applicantSnapshot = {
      name: user.name,
      email: user.email,
      phone: user.phone,
      collegeName: user.collegeName,
      degree: user.degree,
      graduationYear: user.educationYear,
      skills: user.skills,
      resumeUrl: user.resumeUrl,
      githubUrl: user.githubUrl,
      linkedInUrl: user.linkedInUrl,
      portfolioUrl: user.portfolioUrl,
    }
  }
  try {
    const data = await Application.create({
      user: request.auth!.userId,
      targetType: body.targetType,
      target: target._id,
      resumeUrl: applicationResumeUrl,
      coverLetter: body.coverLetter,
      applicantSnapshot,
      whyInterested: body.whyInterested,
      relevantProjects: body.relevantProjects,
    })
    let message = 'Your application was submitted.'
    if (body.targetType === 'internship') {
      const internshipTitle = target.title
      const notificationBody = `Your application for ${internshipTitle} has been received.`
      const delivery = await createReliableNotification(
        request.auth!.userId,
        'Internship application received',
        `${notificationBody}\nYou can track your application from your TechSprout dashboard.`,
        `Application received: ${internshipTitle}`,
      )
      if (delivery.emailError && delivery.emailError !== 'Notifications are disabled.') {
        message += ` Application saved; email delivery failed: ${delivery.emailError}`
      }
    }
    response.status(201).json({ success: true, data, message })
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      const application = await Application.findOne({
        user: request.auth!.userId,
        targetType: body.targetType,
        target: target._id,
      })
      if (!application) throw error
      response.json({
        success: true,
        data: application,
        message:
          application.status === 'Withdrawn'
            ? 'You have already applied for this opportunity and cannot apply again.'
            : 'You have already applied for this opportunity.',
      })
      return
    }
    throw error
  }
}

export const enrollInCourse: RequestHandler = async (request, response) => {
  const body = z.object({ courseId: z.string().refine(isValidObjectId) }).parse(request.body)
  const course = await Course.findOne({ _id: body.courseId, status: 'Active' }).select('_id')
  if (!course) {
    notFound(response, 'Course not found.')
    return
  }
  const existing = await Enrollment.findOne({ user: request.auth!.userId, course: course._id })
  if (existing) {
    response.json({
      success: true,
      data: existing,
      message: 'You are already enrolled in this course.',
    })
    return
  }
  const data = await Enrollment.create({ user: request.auth!.userId, course: course._id })
  await Course.updateOne({ _id: course._id }, { $inc: { studentsCount: 1 } })
  response.status(201).json({ success: true, data, message: 'You are enrolled in this course.' })
}

export const getCourseEnrollment: RequestHandler = async (request, response) => {
  if (!isValidObjectId(request.params.courseId)) {
    notFound(response, 'Enrollment not found.')
    return
  }
  const data = await Enrollment.findOne({
    user: request.auth!.userId,
    course: request.params.courseId,
  }).lean()
  response.json({ success: true, data, message: 'Enrollment loaded.' })
}

export const completeCourseLesson: RequestHandler = async (request, response) => {
  const params = z.object({ courseId: z.string().refine(isValidObjectId) }).parse(request.params)
  const body = z
    .object({
      moduleIndex: z.number().int().min(0),
      lessonIndex: z.number().int().min(0),
    })
    .parse(request.body)
  const [course, enrollment] = await Promise.all([
    Course.findOne({ _id: params.courseId, status: 'Active' }).lean(),
    Enrollment.findOne({ user: request.auth!.userId, course: params.courseId }),
  ])
  if (!course) {
    notFound(response, 'Course not found.')
    return
  }
  if (!enrollment) {
    response
      .status(403)
      .json({ success: false, data: null, message: 'Enroll in this course first.' })
    return
  }
  if (!course.modules[body.moduleIndex]?.lessons[body.lessonIndex]) {
    notFound(response, 'Lesson not found.')
    return
  }
  const lessonKey = `${body.moduleIndex}-${body.lessonIndex}`
  const completedLessons = new Set(enrollment.completedLessons)
  completedLessons.add(lessonKey)
  const lessonCount = course.modules.reduce((count, module) => count + module.lessons.length, 0)
  const progress = lessonCount ? Math.round((completedLessons.size / lessonCount) * 100) : 0
  enrollment.completedLessons = [...completedLessons]
  enrollment.progress = progress
  if (progress === 100) enrollment.completedAt = new Date()
  await enrollment.save()
  response.json({ success: true, data: enrollment, message: 'Lesson marked complete.' })
}

export const registerForEvent: RequestHandler = async (request, response) => {
  if (!(await moduleEnabled('eventsModule'))) {
    response
      .status(404)
      .json({ success: false, data: null, message: 'The events module is disabled.' })
    return
  }
  if (!isValidObjectId(request.params.id)) {
    notFound(response, 'Event not found.')
    return
  }
  const event = await TechEvent.findOne({
    _id: request.params.id,
    status: { $in: ['Open', 'Upcoming'] },
  })
  if (!event) {
    notFound(response, 'Event not found.')
    return
  }
  const user = await User.findById(request.auth!.userId).select('email')
  if (!user) {
    response
      .status(401)
      .json({ success: false, data: null, message: 'Your account is unavailable.' })
    return
  }
  const existing = await EventRegistration.findOne({ user: user._id, event: event._id })
  if (existing?.status === 'Registered' || existing?.status === 'Attended') {
    response.json({
      success: true,
      data: existing,
      message: 'You are already registered for this event.',
    })
    return
  }
  const reservedSlot = await TechEvent.findOneAndUpdate(
    {
      _id: event._id,
      status: { $in: ['Open', 'Upcoming'] },
      $or: [{ registeredCount: { $lt: event.capacity } }, { registeredCount: { $exists: false } }],
    },
    { $inc: { registeredCount: 1 } },
    { returnDocument: 'after' },
  ).select('_id')
  if (!reservedSlot) {
    response
      .status(409)
      .json({ success: false, data: null, message: 'This event has reached capacity.' })
    return
  }
  let registration
  try {
    registration = existing
      ? await EventRegistration.findByIdAndUpdate(
          existing._id,
          { $set: { status: 'Registered', registeredAt: new Date() } },
          { returnDocument: 'after' },
        )
      : await EventRegistration.create({ user: user._id, event: event._id })
  } catch (error) {
    await TechEvent.updateOne({ _id: event._id }, { $inc: { registeredCount: -1 } })
    throw error
  }
  if (!registration) throw new Error('Event registration could not be saved.')
  const delivery = await createReliableNotification(
    request.auth!.userId,
    'Event registration confirmed',
    `Your registration for ${event.title} is confirmed.`,
    `Registration confirmed: ${event.title}`,
  )
  response.status(201).json({
    success: true,
    data: registration,
    message: delivery.emailSent
      ? 'You are registered for this event.'
      : `You are registered. Email confirmation is unavailable: ${delivery.emailError ?? 'Notifications are disabled.'}`,
  })
}

export const submitContactMessage: RequestHandler = async (request, response) => {
  const body = contactSchema.parse(request.body)
  const saved = await ContactMessage.create(body)
  try {
    const sent = await sendPlatformNotificationEmail(
      await contactEmail(),
      `TechSprout contact message from ${body.name}`,
      `${body.name} (${body.email}) wrote:\n\n${body.message}`,
    )
    response.status(201).json({
      success: true,
      data: null,
      message: sent
        ? 'Thanks for contacting TechSprout.'
        : 'Your message was saved, but email was not sent because notifications are disabled or SMTP is not configured.',
    })
  } catch (error) {
    console.error('Contact email failed:', error)
    response.status(503).json({
      success: false,
      data: { id: saved.id },
      message: 'Your message was saved, but the email notification could not be sent.',
    })
    return
  }
}

export const submitServiceInquiry: RequestHandler = async (request, response) => {
  const body = inquirySchema.parse(request.body)
  const saved = await ServiceInquiry.create(body)
  try {
    const sent = await sendPlatformNotificationEmail(
      await contactEmail(),
      `New ${body.service} quote request`,
      `${body.name} (${body.email}) requested a quote.\nBudget: ${body.budget || 'Not specified'}\n\n${body.details}`,
    )
    response.status(201).json({
      success: true,
      data: null,
      message: sent
        ? 'Your quote request was received.'
        : 'Your inquiry was saved, but email was not sent because notifications are disabled or SMTP is not configured.',
    })
  } catch (error) {
    console.error('Service inquiry email failed:', error)
    response.status(503).json({
      success: false,
      data: { id: saved.id },
      message: 'Your inquiry was saved, but the email notification could not be sent.',
    })
    return
  }
}

export const submitEducatorRequest: RequestHandler = async (request, response) => {
  const body = educatorRequestSchema.parse(request.body)
  const saved = await EducatorRequest.create(body)
  try {
    const sent = await sendPlatformNotificationEmail(
      await contactEmail(),
      `Educator application from ${body.name}`,
      `${body.name} (${body.email}) applied to become an educator in ${body.expertise}.`,
    )
    response.status(201).json({
      success: true,
      data: saved,
      message: sent
        ? 'Your educator application was received.'
        : 'Your application was saved, but email was not sent because notifications are disabled or SMTP is not configured.',
    })
  } catch (error) {
    console.error('Educator request email failed:', error)
    response.status(503).json({
      success: false,
      data: { id: saved.id },
      message: 'Your application was saved, but the email notification could not be sent.',
    })
    return
  }
}
