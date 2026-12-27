import bcrypt from 'bcryptjs'
import type { Request, RequestHandler } from 'express'
import { isValidObjectId } from 'mongoose'
import { z } from 'zod'
import {
  Application,
  Attempt,
  Certificate,
  Course,
  Enrollment,
  EventRegistration,
  Internship,
  Job,
  Notification,
  SystemSetting,
  TechEvent,
  User,
} from '../models/index.js'
import { User as UserModel } from '../models/user.model.js'
import { getProfileCompletion, serializeUser } from '../services/profile-completion.js'

const optionalText = (max: number) => z.string().trim().max(max).optional()
const profileUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    if (!value) return true
    if (/^\/uploads\/[a-zA-Z0-9._-]+$/.test(value)) return true
    try {
      return ['https:', 'http:'].includes(new URL(value).protocol)
    } catch {
      return false
    }
  }, 'Enter a valid URL.')
  .optional()
  .or(z.literal(''))
const profileDate = z
  .string()
  .optional()
  .or(z.literal(''))
  .refine((value) => {
    if (!value) return true
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const date = new Date(value)
    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value &&
      date.getTime() <= Date.now()
    )
  }, 'Enter a valid date that is not in the future.')
const profileChangesSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    phone: optionalText(40).refine(
      (value) => !value || /^\+?[1-9]\d{7,14}$/.test(value.replace(/[\s()-]/g, '')),
      'Enter a valid phone number.',
    ),
    bio: optionalText(2000),
    skills: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    resumeUrl: profileUrl,
    avatar: profileUrl,
    dateOfBirth: profileDate,
    gender: z
      .enum(['Female', 'Male', 'Non-binary', 'Prefer not to say'])
      .optional()
      .or(z.literal('')),
    collegeName: optionalText(160),
    degree: optionalText(120),
    specialization: optionalText(120),
    educationYear: optionalText(60),
    currentSemester: optionalText(40),
    preferredInternshipDomain: optionalText(120),
    experienceLevel: z.enum(['Fresher', 'Experienced']).optional().or(z.literal('')),
    linkedInUrl: profileUrl,
    githubUrl: profileUrl,
    portfolioUrl: profileUrl,
    currentCity: optionalText(120),
    state: optionalText(120),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'At least one profile field is required.')

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1).max(72),
    newPassword: z.string().min(8).max(72),
  })
  .strict()
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: 'Choose a password different from your current one.',
    path: ['newPassword'],
  })

function respond(response: Parameters<RequestHandler>[1], data: unknown, message: string) {
  response.json({ success: true, data, message })
}

export const getStudentDashboard: RequestHandler = async (request, response) => {
  const userId = request.auth!.userId
  const now = new Date()
  const notificationsSetting = await SystemSetting.findOne({ key: 'notifications' }).lean()
  const registeredEventIds = await EventRegistration.distinct('event', {
    user: userId,
    status: 'Registered',
  })
  const [
    profileUser,
    applications,
    completedQuizzes,
    upcomingEventsCount,
    certificates,
    enrollments,
    registrations,
    courses,
    notifications,
  ] = await Promise.all([
    User.findById(userId)
      .select(
        'name email emailVerified avatar phone dateOfBirth collegeName degree specialization educationYear skills preferredInternshipDomain experienceLevel linkedInUrl githubUrl currentCity state resumeUrl',
      )
      .lean(),
    Application.countDocuments({ user: userId, status: { $ne: 'Withdrawn' } }),
    Attempt.countDocuments({ user: userId, targetType: 'Quiz', submittedAt: { $exists: true } }),
    TechEvent.countDocuments({ _id: { $in: registeredEventIds }, date: { $gte: now } }),
    Certificate.countDocuments({
      user: userId,
      revokedAt: { $exists: false },
      status: { $nin: ['PendingApproval', 'Rejected'] },
    }),
    Enrollment.find({ user: userId })
      .sort({ enrolledAt: -1 })
      .limit(4)
      .populate({ path: 'course', select: 'title category thumbnail' })
      .lean(),
    EventRegistration.find({ user: userId, status: 'Registered' })
      .sort({ registeredAt: 1 })
      .limit(8)
      .populate({
        path: 'event',
        match: { date: { $gte: now } },
        select: 'title type date time mode venue banner status',
      })
      .lean(),
    Course.find({ status: 'Active' }).sort({ rating: -1 }).limit(12).lean(),
    notificationsSetting?.value === false
      ? Promise.resolve([])
      : Notification.find({ user: userId }).sort({ createdAt: -1 }).limit(5).lean(),
  ])
  const enrolledCourseIds = new Set(enrollments.map((entry) => String(entry.course?._id ?? '')))
  const recommendedCourses = courses
    .filter((course) => !enrolledCourseIds.has(String(course._id)))
    .slice(0, 4)
  const profileCompletion = getProfileCompletion(profileUser ?? {})

  respond(
    response,
    {
      profile: {
        name: profileUser?.name ?? '',
        avatar: profileUser?.avatar,
        emailVerified: profileUser?.emailVerified !== false,
        ...profileCompletion,
      },
      stats: { applications, completedQuizzes, upcomingEvents: upcomingEventsCount, certificates },
      learningProgress: enrollments,
      upcomingEvents: registrations.filter((registration) => registration.event),
      recommendedCourses,
      notifications,
    },
    'Student dashboard loaded.',
  )
}

export const listStudentApplications: RequestHandler = async (request, response) => {
  const query = z
    .object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(50).default(10),
      targetType: z.enum(['internship', 'job']).optional(),
      targetIds: z
        .string()
        .optional()
        .transform((value) => value?.split(',').filter(Boolean) ?? [])
        .refine(
          (ids) => ids.length <= 50 && ids.every((id) => isValidObjectId(id)),
          'Choose valid listing IDs.',
        ),
      status: z
        .enum([
          'Applied',
          'Pending',
          'Under Review',
          'Shortlisted',
          'Interviewed',
          'Offer',
          'Rejected',
          'Hired',
          'Withdrawn',
        ])
        .optional(),
    })
    .parse(request.query)
  const filter = {
    user: request.auth!.userId,
    ...(query.targetType ? { targetType: query.targetType } : {}),
    ...(query.targetIds.length ? { target: { $in: query.targetIds } } : {}),
    ...(query.status ? { status: query.status } : {}),
  }
  const [applications, total] = await Promise.all([
    Application.find(filter)
      .sort({ appliedAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    Application.countDocuments(filter),
  ])
  const internshipIds = applications
    .filter((application) => application.targetType === 'internship')
    .map((application) => application.target)
  const jobIds = applications
    .filter((application) => application.targetType === 'job')
    .map((application) => application.target)
  const [internships, jobs] = await Promise.all([
    Internship.find({ _id: { $in: internshipIds } })
      .select('title company mode duration category description stipend openings deadline')
      .lean(),
    Job.find({ _id: { $in: jobIds } })
      .select('title company mode type salary')
      .lean(),
  ])
  const listings = new Map(
    [...internships, ...jobs].map((listing) => [String(listing._id), listing]),
  )
  const data = applications.map((application) => ({
    ...application,
    listing: listings.get(String(application.target)) ?? null,
  }))

  response.json({
    success: true,
    data,
    message: 'Your applications loaded.',
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.ceil(total / query.limit),
    },
  })
}

export const listStudentCourses: RequestHandler = async (request, response) => {
  const query = z
    .object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(50).default(10),
      status: z.enum(['Enrolled', 'In Progress', 'Completed']).optional(),
    })
    .parse(request.query)
  const filter: Record<string, unknown> = { user: request.auth!.userId }
  if (query.status === 'Enrolled') {
    filter.progress = 0
    filter.completedAt = { $exists: false }
  } else if (query.status === 'In Progress') {
    filter.progress = { $gt: 0, $lt: 100 }
    filter.completedAt = { $exists: false }
  } else if (query.status === 'Completed') {
    filter.$or = [{ completedAt: { $exists: true } }, { progress: 100 }]
  }
  const [enrollments, total] = await Promise.all([
    Enrollment.find(filter)
      .sort({ enrolledAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate({ path: 'course', select: 'title category thumbnail' })
      .lean(),
    Enrollment.countDocuments(filter),
  ])
  const data = enrollments.map((enrollment) => ({
    ...enrollment,
    status:
      enrollment.completedAt || enrollment.progress >= 100
        ? 'Completed'
        : enrollment.progress > 0
          ? 'In Progress'
          : 'Enrolled',
  }))
  response.json({
    success: true,
    data,
    message: 'Your enrolled courses loaded.',
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.ceil(total / query.limit),
    },
  })
}

export const withdrawStudentApplication: RequestHandler = async (request, response) => {
  if (!isValidObjectId(request.params.id)) {
    response.status(404).json({ success: false, data: null, message: 'Application not found.' })
    return
  }
  const application = await Application.findOne({
    _id: request.params.id,
    user: request.auth!.userId,
  })
  if (!application) {
    response.status(404).json({ success: false, data: null, message: 'Application not found.' })
    return
  }
  if (application.status !== 'Applied') {
    response.status(409).json({
      success: false,
      data: null,
      message: 'An application can only be withdrawn before it is reviewed.',
    })
    return
  }
  if (application.targetType === 'internship') {
    application.status = 'Withdrawn'
    await application.save()
    respond(
      response,
      null,
      'Your application was withdrawn. You cannot reapply to this internship.',
    )
    return
  }
  await application.deleteOne()
  respond(response, null, 'Your application was withdrawn.')
}

export const listStudentEvents: RequestHandler = async (request, response) => {
  const registrations = await EventRegistration.find({
    user: request.auth!.userId,
    status: { $in: ['Registered', 'Attended'] },
  })
    .sort({ registeredAt: -1 })
    .populate({
      path: 'event',
      select: 'title type description date time mode venue banner status',
    })
    .lean()
  respond(
    response,
    registrations.filter((registration) => registration.event),
    'Your event participation loaded.',
  )
}

export const cancelStudentEvent: RequestHandler = async (request, response) => {
  if (!isValidObjectId(request.params.id)) {
    response.status(404).json({ success: false, data: null, message: 'Registration not found.' })
    return
  }
  const registration = await EventRegistration.findOneAndUpdate(
    { _id: request.params.id, user: request.auth!.userId, status: 'Registered' },
    { $set: { status: 'Cancelled' } },
    { new: true },
  )
  if (!registration) {
    response.status(409).json({
      success: false,
      data: null,
      message: 'This registration cannot be cancelled.',
    })
    return
  }
  await TechEvent.updateOne(
    { _id: registration.event, registeredCount: { $gt: 0 } },
    { $inc: { registeredCount: -1 } },
  )
  respond(response, registration, 'Your event registration was cancelled.')
}

export const listStudentCertificates: RequestHandler = async (request, response) => {
  const certificates = await Certificate.find({
    user: request.auth!.userId,
    revokedAt: { $exists: false },
    status: { $nin: ['PendingApproval', 'Rejected'] },
  })
    .sort({ issuedAt: -1 })
    .lean()
  respond(response, certificates, 'Your certificates loaded.')
}

export const getStudentProfile: RequestHandler = async (request, response) => {
  const user = await User.findById(request.auth!.userId)
  if (!user) {
    response
      .status(404)
      .json({ success: false, data: null, message: 'Your account was not found.' })
    return
  }
  respond(response, serializeUser(user), 'Your profile loaded.')
}

export const updateStudentProfile: RequestHandler = async (request, response) => {
  const changes = profileChangesSchema.parse(request.body)
  const user = await User.findById(request.auth!.userId)
  if (!user) {
    response
      .status(404)
      .json({ success: false, data: null, message: 'Your account was not found.' })
    return
  }
  if (changes.resumeUrl && changes.resumeUrl !== user.resumeUrl) {
    response.status(400).json({
      success: false,
      data: null,
      message: 'Upload your resume as a PDF using the profile upload control.',
    })
    return
  }
  const updates: Record<string, unknown> = { ...changes }
  if (changes.phone) updates.phone = changes.phone.replace(/[\s()-]/g, '')
  if (changes.dateOfBirth !== undefined) {
    updates.dateOfBirth = changes.dateOfBirth ? new Date(changes.dateOfBirth) : null
  }
  if (changes.gender === '') updates.gender = null
  if (changes.experienceLevel === '') updates.experienceLevel = null
  user.set(updates)
  const completion = getProfileCompletion(user)
  user.profileCompleted = completion.profileCompleted
  user.profileCompletionPercentage = completion.profileCompletionPercentage
  await user.save()
  respond(response, serializeUser(user), 'Your profile was updated.')
}

export const changeStudentPassword: RequestHandler = async (request, response) => {
  const { currentPassword, newPassword } = passwordSchema.parse(request.body)
  const user = await UserModel.findById(request.auth!.userId).select(
    '+passwordHash +refreshTokenHash',
  )
  if (!user) {
    response
      .status(404)
      .json({ success: false, data: null, message: 'Your account was not found.' })
    return
  }
  if (!user.passwordHash || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    response
      .status(400)
      .json({ success: false, data: null, message: 'Current password is incorrect.' })
    return
  }
  user.passwordHash = await bcrypt.hash(newPassword, 12)
  user.refreshTokenHash = undefined
  await user.save()
  respond(response, null, 'Password updated. Sign in again to continue.')
}
