import { randomBytes } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import type { Request, RequestHandler, Response } from 'express'
import { type Model, type QueryFilter, type SortOrder, isValidObjectId, Types } from 'mongoose'
import { z } from 'zod'
import { env } from '../config/env.js'
import {
  navigationDefaults,
  navigationKeys,
  normalizeNavigationSettings,
} from '../config/navigation.js'
import { requirePermission } from '../middleware/auth.js'
import {
  Application,
  AssessmentTest,
  AuditLog,
  Attempt,
  Certificate,
  Course,
  EducatorRequest,
  Enrollment,
  EventRegistration,
  Internship,
  InternshipEvaluation,
  InternshipTask,
  Job,
  Notification,
  OfferLetter,
  Quiz,
  SystemSetting,
  TechEvent,
  User,
} from '../models/index.js'
import { uploadDirectory } from '../config/upload-directory.js'
import { hashToken } from '../middleware/auth.js'
import { listingOwnerScope, listingRecordFilter } from '../services/listing-ownership.js'
import { sendPasswordResetEmail, sendPlatformNotificationEmail } from '../services/mailer.js'
import { issueOfferLetterForApplication } from '../services/offer-letters.js'
import { createReliableNotification } from '../services/reliable-notifications.js'

const resourceSchema = z.enum([
  'internships',
  'jobs',
  'courses',
  'events',
  'tests',
  'quizzes',
  'certificates',
])
type AdminResource = z.infer<typeof resourceSchema>

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).default(''),
  status: z.string().trim().max(60).optional(),
  sortBy: z.string().trim().max(40).optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
})

const userListSchema = listQuerySchema.extend({
  role: z.enum(['SuperAdmin', 'Admin', 'Educator', 'Recruiter', 'Student']).optional(),
  sortBy: z
    .enum(['name', 'email', 'role', 'status', 'createdAt', 'lastLogin'])
    .default('createdAt'),
})

const testQuestionSchema = z
  .object({
    text: z.string().trim().min(3).max(1000),
    options: z.array(z.string().trim().min(1).max(500)).length(4),
    correctIndex: z.number().int().min(0).max(3),
    explanation: z.string().trim().max(2000).default(''),
  })
  .strict()

const lessonSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    videoUrl: z.string().trim().max(2048).default(''),
    duration: z.string().trim().max(40).default('0 min'),
  })
  .strict()

const moduleSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    lessons: z.array(lessonSchema).max(100).default([]),
  })
  .strict()

const internshipSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    company: z.string().trim().min(2).max(160),
    description: z.string().trim().min(10).max(10000),
    skills: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
    eligibility: z.array(z.string().trim().min(1).max(300)).max(30).default([]),
    responsibilities: z.array(z.string().trim().min(1).max(300)).max(30).default([]),
    duration: z.string().trim().min(2).max(80),
    startDate: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.coerce.date().optional(),
    ),
    endDate: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.coerce.date().optional(),
    ),
    mode: z.enum(['Remote', 'Hybrid', 'On-site']),
    compensationType: z.enum(['Paid', 'Unpaid']).default('Unpaid'),
    stipend: z.string().trim().max(80).default('Unpaid'),
    category: z.string().trim().min(2).max(80),
    openings: z.number().int().min(1).max(10000).default(1),
    deadline: z.coerce.date(),
    status: z.enum(['Active', 'Closed', 'Draft', 'Archived']).default('Active'),
  })
  .strict()

function validateInternshipDates(
  value: { startDate?: Date; endDate?: Date },
  context: z.RefinementCtx,
) {
  if (value.startDate && value.endDate && value.endDate < value.startDate) {
    context.addIssue({
      code: 'custom',
      path: ['endDate'],
      message: 'The internship end date must be on or after its start date.',
    })
  }
}

const createInternshipSchema = internshipSchema.superRefine(validateInternshipDates)
const updateInternshipSchema = internshipSchema.partial().superRefine(validateInternshipDates)

const jobSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    company: z.string().trim().min(2).max(160),
    logo: z.string().trim().max(2048).optional().or(z.literal('')),
    location: z.string().trim().min(2).max(160),
    mode: z.enum(['Remote', 'Hybrid', 'On-site']),
    type: z.enum(['Full Time', 'Part Time']),
    salary: z.string().trim().min(2).max(100),
    department: z.string().trim().min(2).max(120),
    description: z.string().trim().min(10).max(10000),
    requirements: z.array(z.string().trim().min(1).max(300)).max(50).default([]),
    status: z.enum(['Active', 'Closed']).default('Active'),
  })
  .strict()

const courseSchema = z
  .object({
    title: z.string().trim().min(2).max(180),
    instructor: z.string().refine(isValidObjectId, 'Choose a valid instructor.'),
    description: z.string().trim().min(10).max(10000),
    category: z.string().trim().min(2).max(100),
    level: z.enum(['Beginner', 'Intermediate', 'Expert']),
    price: z.number().min(0).max(1_000_000),
    thumbnail: z.string().trim().max(2048).optional().or(z.literal('')),
    modules: z.array(moduleSchema).max(100).default([]),
    status: z.enum(['Active', 'Draft', 'Pending']).default('Draft'),
  })
  .strict()

const eventSchema = z
  .object({
    title: z.string().trim().min(2).max(180),
    type: z.enum(['Live Workshop', 'Webinar', 'Hackathon']),
    description: z.string().trim().min(10).max(10000),
    date: z.coerce.date(),
    time: z.string().trim().min(2).max(40),
    mode: z.enum(['Online', 'In-person', 'Hybrid']),
    venue: z.string().trim().max(300).optional().or(z.literal('')),
    link: z.string().trim().max(2048).optional().or(z.literal('')),
    capacity: z.number().int().min(1).max(1_000_000),
    banner: z.string().trim().max(2048).optional().or(z.literal('')),
    status: z.enum(['Open', 'Closed', 'Upcoming', 'Draft']),
  })
  .strict()

const assessmentQuestionsSchema = z.array(testQuestionSchema).min(1).max(500)

const testSchema = z
  .object({
    name: z.string().trim().min(2).max(180),
    questions: assessmentQuestionsSchema,
    duration: z.number().int().min(1).max(600),
    scheduledAt: z.coerce.date(),
    passingScore: z.number().min(0).max(100).default(60),
    status: z.enum(['Upcoming', 'Live', 'Completed']).default('Upcoming'),
    assignedUsers: z
      .array(z.string().refine(isValidObjectId, 'Choose valid student accounts.'))
      .max(10000)
      .default([]),
    maxAttempts: z.number().int().min(0).max(100).default(0),
  })
  .strict()

const quizSchema = z
  .object({
    name: z.string().trim().min(2).max(180),
    course: z
      .string()
      .refine(isValidObjectId)
      .optional()
      .or(z.literal(''))
      .transform((value) => (value ? value : undefined)),
    questions: assessmentQuestionsSchema,
    status: z.enum(['Draft', 'Published']).default('Draft'),
    timeLimit: z.number().int().min(1).max(600),
    maxAttempts: z.number().int().min(0).max(100).default(0),
  })
  .strict()

const certificateSchema = z
  .object({
    user: z.string().refine(isValidObjectId),
    type: z.enum(['Course', 'Internship', 'Event', 'Quiz']),
    referenceId: z.string().refine(isValidObjectId),
    template: z.string().trim().min(2).max(100).default('default'),
  })
  .strict()

const userCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254),
    password: z.string().min(8).max(72),
    role: z.enum(['SuperAdmin', 'Admin', 'Educator', 'Recruiter', 'Student']),
    status: z.enum(['Active', 'Inactive', 'Banned']).default('Active'),
  })
  .strict()

const userUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().email().max(254).optional(),
    role: z.enum(['SuperAdmin', 'Admin', 'Educator', 'Recruiter', 'Student']).optional(),
    status: z.enum(['Active', 'Inactive', 'Banned']).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required.')

const settingsSchema = z
  .object({
    jobsModule: z.boolean().optional(),
    eventsModule: z.boolean().optional(),
    notifications: z.boolean().optional(),
    allowRegistrations: z.boolean().optional(),
    studentPortalEnabled: z.boolean().optional(),
    educatorPortalEnabled: z.boolean().optional(),
    recruiterPortalEnabled: z.boolean().optional(),
    maintenanceMode: z.boolean().optional(),
    navigation: z
      .record(z.string(), z.boolean())
      .refine(
        (value) =>
          Object.keys(value).every((key) =>
            navigationKeys.includes(key as (typeof navigationKeys)[number]),
          ),
        'Unknown navigation option.',
      )
      .optional(),
    siteName: z.string().trim().min(2).max(100).optional(),
    contactEmail: z.string().trim().email().max(254).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Choose at least one setting to update.')

const applicationStatusSchema = z
  .object({
    status: z.enum([
      'Applied',
      'Pending',
      'Under Review',
      'Shortlisted',
      'Selected',
      'Interviewed',
      'Offer',
      'Rejected',
      'Hired',
      'Withdrawn',
    ]),
  })
  .strict()

function respond(response: Response, data: unknown, message: string, status = 200) {
  response.status(status).json({ success: true, data, message })
}

function fail(response: Response, status: number, message: string) {
  response.status(status).json({ success: false, data: null, message })
}

function requestParam(request: Request, key: string) {
  const value = request.params[key]
  return typeof value === 'string' ? value : (value?.[0] ?? '')
}

function escapedSearch(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function getResourceFields(resource: AdminResource) {
  const fields: Record<AdminResource, string[]> = {
    internships: ['title', 'company', 'category', 'description', 'eligibility', 'responsibilities'],
    jobs: ['title', 'company', 'department', 'location', 'description'],
    courses: ['title', 'category', 'description'],
    events: ['title', 'type', 'description'],
    tests: ['name'],
    quizzes: ['name'],
    certificates: ['certificateId', 'type', 'template'],
  }
  return fields[resource]
}

function resourcePermission(resource: AdminResource) {
  return resource
}

export function requireAdminResourcePermission(
  action: 'create' | 'read' | 'update' | 'delete',
): RequestHandler {
  return (request, response, next) => {
    const parsed = resourceSchema.safeParse(requestParam(request, 'resource'))
    if (!parsed.success) {
      fail(response, 404, 'Admin resource not found.')
      return
    }
    return requirePermission(resourcePermission(parsed.data), action)(request, response, next)
  }
}

async function writeAudit(
  request: Request,
  action: string,
  resource: string,
  details?: Record<string, unknown>,
) {
  await AuditLog.create({
    actor: new Types.ObjectId(request.auth!.userId),
    action,
    resource,
    details,
  })
}

function makeFilter<T>(query: z.infer<typeof listQuerySchema>, fields: string[]): QueryFilter<T> {
  const filter: Record<string, unknown> = {}
  if (query.status && query.status !== 'all') filter.status = query.status
  if (query.search) {
    const matcher = new RegExp(escapedSearch(query.search), 'i')
    filter.$or = fields.map((field) => ({ [field]: matcher }))
  }
  return filter as QueryFilter<T>
}

async function paginate<T>(
  model: Model<T>,
  query: z.infer<typeof listQuerySchema>,
  fields: string[],
  defaultSort: string,
  populate?: { path: string; select: string },
  scope: Record<string, unknown> = {},
) {
  const filter = { ...makeFilter<T>(query, fields), ...scope } as QueryFilter<T>
  const sortBy = query.sortBy || defaultSort
  const direction: SortOrder = query.order === 'asc' ? 1 : -1
  let cursor = model
    .find(filter)
    .sort({ [sortBy]: direction })
    .skip((query.page - 1) * query.limit)
    .limit(query.limit)
  if (populate) cursor = cursor.populate(populate.path, populate.select) as typeof cursor
  const [data, total] = await Promise.all([cursor.lean(), model.countDocuments(filter)])
  return {
    data: data as unknown[],
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.ceil(total / query.limit),
    },
  }
}

async function listResource(
  resource: AdminResource,
  query: z.infer<typeof listQuerySchema>,
  ownerScope: Record<string, unknown> = {},
) {
  switch (resource) {
    case 'internships': {
      const result = await paginate(
        Internship,
        query,
        getResourceFields(resource),
        'createdAt',
        undefined,
        ownerScope,
      )
      const ids = result.data.map((record) => (record as { _id: unknown })._id)
      const counts = await Application.aggregate([
        { $match: { targetType: 'internship', target: { $in: ids } } },
        { $group: { _id: '$target', count: { $sum: 1 } } },
      ])
      const lookup = new Map(counts.map((entry) => [String(entry._id), entry.count]))
      result.data = result.data.map((record) => {
        const row = record as Record<string, unknown>
        return { ...row, applicants: lookup.get(String(row._id)) ?? 0 }
      })
      return result
    }
    case 'jobs': {
      const result = await paginate(
        Job,
        query,
        getResourceFields(resource),
        'postedAt',
        undefined,
        ownerScope,
      )
      const ids = result.data.map((record) => (record as { _id: unknown })._id)
      const counts = await Application.aggregate([
        { $match: { targetType: 'job', target: { $in: ids } } },
        { $group: { _id: '$target', count: { $sum: 1 } } },
      ])
      const lookup = new Map(counts.map((entry) => [String(entry._id), entry.count]))
      result.data = result.data.map((record) => {
        const row = record as Record<string, unknown>
        return { ...row, applicants: lookup.get(String(row._id)) ?? 0 }
      })
      return result
    }
    case 'courses': {
      const result = await paginate(Course, query, getResourceFields(resource), 'createdAt', {
        path: 'instructor',
        select: 'name email',
      })
      const ids = result.data.map((record) => (record as { _id: unknown })._id)
      const counts = await Enrollment.aggregate([
        { $match: { course: { $in: ids } } },
        { $group: { _id: '$course', count: { $sum: 1 } } },
      ])
      const lookup = new Map(counts.map((entry) => [String(entry._id), entry.count]))
      result.data = result.data.map((record) => {
        const row = record as Record<string, unknown>
        return { ...row, enrollmentCount: lookup.get(String(row._id)) ?? 0 }
      })
      return result
    }
    case 'events': {
      const result = await paginate(TechEvent, query, getResourceFields(resource), 'date')
      const ids = result.data.map((record) => (record as { _id: unknown })._id)
      const counts = await EventRegistration.aggregate([
        { $match: { event: { $in: ids }, status: { $ne: 'Cancelled' } } },
        { $group: { _id: '$event', count: { $sum: 1 } } },
      ])
      const lookup = new Map(counts.map((entry) => [String(entry._id), entry.count]))
      result.data = result.data.map((record) => {
        const row = record as Record<string, unknown>
        return { ...row, registrationCount: lookup.get(String(row._id)) ?? 0 }
      })
      return result
    }
    case 'tests':
      return paginate(AssessmentTest, query, getResourceFields(resource), 'scheduledAt')
    case 'quizzes':
      return paginate(Quiz, query, getResourceFields(resource), 'updatedAt')
    case 'certificates':
      return paginate(Certificate, query, getResourceFields(resource), 'issuedAt', {
        path: 'user',
        select: 'name email',
      })
  }
}

export const listAdminResource: RequestHandler = async (request, response) => {
  const resource = resourceSchema.parse(requestParam(request, 'resource'))
  const query = listQuerySchema.parse(request.query)
  const ownerScope = listingOwnerScope(request.auth!.role, request.auth!.userId)
  const result = await listResource(resource, query, ownerScope)
  response.json({ success: true, ...result, message: 'Admin records loaded.' })
}

export const createAdminResource: RequestHandler = async (request, response) => {
  const resource = resourceSchema.parse(requestParam(request, 'resource'))
  const actor = new Types.ObjectId(request.auth!.userId)
  let created: unknown
  let successMessage = 'Record created.'

  switch (resource) {
    case 'internships': {
      const body = createInternshipSchema.parse(request.body)
      created = await Internship.create({ ...body, createdBy: actor })
      break
    }
    case 'jobs': {
      const body = jobSchema.parse(request.body)
      created = await Job.create(
        request.auth!.role === 'Recruiter' ? { ...body, createdBy: actor } : body,
      )
      break
    }
    case 'courses':
      created = await Course.create(courseSchema.parse(request.body))
      break
    case 'events':
      created = await TechEvent.create({ ...eventSchema.parse(request.body), createdBy: actor })
      break
    case 'tests':
      created = await AssessmentTest.create(testSchema.parse(request.body))
      break
    case 'quizzes':
      created = await Quiz.create(quizSchema.parse(request.body))
      break
    case 'certificates': {
      const body = certificateSchema.parse(request.body)
      const existing = await Certificate.exists({
        user: body.user,
        type: body.type,
        referenceId: body.referenceId,
      })
      if (existing) {
        fail(response, 409, 'A certificate already exists for this recipient and program.')
        return
      }
      if (body.type === 'Internship') {
        const [eligibleApplication, evaluation] = await Promise.all([
          Application.exists({
            user: body.user,
            targetType: 'internship',
            target: body.referenceId,
            status: { $in: ['Selected', 'Hired'] },
          }),
          InternshipEvaluation.findOne({
            user: body.user,
            internship: body.referenceId,
            rank: { $in: [1, 2, 3] },
          }).select('_id'),
        ])
        if (!eligibleApplication || !evaluation) {
          fail(
            response,
            409,
            'Internship certificates require an active selected intern with a manually assigned top-three rank.',
          )
          return
        }
      }
      const certificateId = `TS-${new Date().getFullYear()}-${randomBytes(4).toString('hex').toUpperCase()}`
      const approvalRequired = body.type === 'Internship'
      created = await Certificate.create({
        ...body,
        certificateId,
        status: approvalRequired ? 'PendingApproval' : 'Approved',
        ...(approvalRequired
          ? { approvalRequestedBy: actor }
          : { approvedBy: actor, approvedAt: new Date() }),
      })
      successMessage = approvalRequired
        ? 'Internship certificate submitted for approval.'
        : 'Certificate issued.'
      break
    }
  }

  await writeAudit(request, 'ADMIN_RESOURCE_CREATED', resource, {
    recordId: (created as { id?: string }).id,
  })
  respond(response, created, successMessage, 201)
}

export const updateAdminResource: RequestHandler = async (request, response) => {
  const resource = resourceSchema.parse(requestParam(request, 'resource'))
  const id = requestParam(request, 'id')
  if (!isValidObjectId(id)) {
    fail(response, 404, 'Record not found.')
    return
  }
  let updated: unknown
  switch (resource) {
    case 'internships':
      updated = await Internship.findOneAndUpdate(
        listingRecordFilter(request.auth!.role, request.auth!.userId, id),
        { $set: updateInternshipSchema.parse(request.body) },
        { new: true, runValidators: true },
      )
      break
    case 'jobs':
      updated = await Job.findOneAndUpdate(
        listingRecordFilter(request.auth!.role, request.auth!.userId, id),
        { $set: jobSchema.partial().parse(request.body) },
        { new: true, runValidators: true },
      )
      break
    case 'courses':
      updated = await Course.findByIdAndUpdate(
        id,
        { $set: courseSchema.partial().parse(request.body) },
        { new: true, runValidators: true },
      )
      break
    case 'events':
      updated = await TechEvent.findByIdAndUpdate(
        id,
        { $set: eventSchema.partial().parse(request.body) },
        { new: true, runValidators: true },
      )
      break
    case 'tests':
      updated = await AssessmentTest.findByIdAndUpdate(
        id,
        { $set: testSchema.partial().parse(request.body) },
        { new: true, runValidators: true },
      )
      break
    case 'quizzes':
      updated = await Quiz.findByIdAndUpdate(
        id,
        { $set: quizSchema.partial().parse(request.body) },
        { new: true, runValidators: true },
      )
      break
    case 'certificates':
      fail(response, 405, 'Certificates are managed using the revoke and resend actions.')
      return
  }

  if (!updated) {
    fail(response, 404, 'Record not found.')
    return
  }
  await writeAudit(request, 'ADMIN_RESOURCE_UPDATED', resource, { recordId: id })
  respond(response, updated, 'Record updated.')
}

export const deleteAdminResource: RequestHandler = async (request, response) => {
  const resource = resourceSchema.parse(requestParam(request, 'resource'))
  const id = requestParam(request, 'id')
  if (!isValidObjectId(id)) {
    fail(response, 404, 'Record not found.')
    return
  }
  let deleted = false
  switch (resource) {
    case 'internships':
      deleted =
        (
          await Internship.deleteOne(
            listingRecordFilter(request.auth!.role, request.auth!.userId, id),
          )
        ).deletedCount === 1
      break
    case 'jobs':
      deleted =
        (
          await Job.deleteOne(listingRecordFilter(request.auth!.role, request.auth!.userId, id))
        ).deletedCount === 1
      break
    case 'courses':
      deleted = (await Course.deleteOne({ _id: id })).deletedCount === 1
      break
    case 'events':
      deleted = (await TechEvent.deleteOne({ _id: id })).deletedCount === 1
      break
    case 'tests':
      deleted = (await AssessmentTest.deleteOne({ _id: id })).deletedCount === 1
      break
    case 'quizzes':
      deleted = (await Quiz.deleteOne({ _id: id })).deletedCount === 1
      break
    case 'certificates':
      deleted =
        (
          await Certificate.updateOne(
            { _id: id, revokedAt: { $exists: false } },
            { $set: { revokedAt: new Date() } },
          )
        ).modifiedCount === 1
      break
  }
  if (!deleted) {
    fail(response, 404, 'Record not found.')
    return
  }
  if (resource === 'certificates') {
    const certificate = await Certificate.findById(id).select('certificateId').lean()
    if (certificate?.certificateId && /^[A-Z0-9-]+$/.test(certificate.certificateId)) {
      await fs.rm(
        path.join(uploadDirectory, 'certificates', `${certificate.certificateId}.pdf`),
        { force: true },
      )
    }
  }
  await writeAudit(
    request,
    resource === 'certificates' ? 'CERTIFICATE_REVOKED' : 'ADMIN_RESOURCE_DELETED',
    resource,
    { recordId: id },
  )
  respond(
    response,
    { id },
    resource === 'certificates' ? 'Certificate revoked.' : 'Record deleted.',
  )
}

export const listAdminUsers: RequestHandler = async (request, response) => {
  const query = userListSchema.parse(request.query)
  const filter: Record<string, unknown> = {}
  if (query.role) filter.role = query.role
  if (query.status && query.status !== 'all') filter.status = query.status
  if (query.search) {
    const matcher = new RegExp(escapedSearch(query.search), 'i')
    filter.$or = [{ name: matcher }, { email: matcher }]
  }
  const [users, total] = await Promise.all([
    User.find(filter)
      .select('name email role status avatar phone createdAt lastLogin')
      .sort({ [query.sortBy]: query.order === 'asc' ? 1 : -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    User.countDocuments(filter),
  ])
  response.json({
    success: true,
    data: users,
    meta: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) },
    message: 'Users loaded.',
  })
}

export const createAdminUser: RequestHandler = async (request, response) => {
  const body = userCreateSchema.parse(request.body)
  const passwordHash = await bcrypt.hash(body.password, 12)
  const user = await User.create({ ...body, passwordHash })
  await writeAudit(request, 'ADMIN_USER_CREATED', 'users', {
    userId: user.id,
    role: user.role,
  })
  respond(
    response,
    { id: user.id, name: user.name, email: user.email, role: user.role, status: user.status },
    'User created.',
    201,
  )
}

export const updateAdminUser: RequestHandler = async (request, response) => {
  const id = requestParam(request, 'id')
  if (!isValidObjectId(id)) {
    fail(response, 404, 'User not found.')
    return
  }
  const body = userUpdateSchema.parse(request.body)
  if (id === request.auth!.userId && body.status && body.status !== 'Active') {
    fail(response, 409, 'You cannot deactivate your own account.')
    return
  }
  if (id === request.auth!.userId && body.role && body.role !== 'SuperAdmin') {
    fail(response, 409, 'You cannot change your own administrator role.')
    return
  }
  const updated = await User.findByIdAndUpdate(
    id,
    { $set: body },
    { new: true, runValidators: true },
  )
    .select('name email role status avatar phone createdAt lastLogin')
    .lean()
  if (!updated) {
    fail(response, 404, 'User not found.')
    return
  }
  await writeAudit(request, 'ADMIN_USER_UPDATED', 'users', { userId: id, changes: body })
  respond(response, updated, 'User updated.')
}

export const deleteAdminUser: RequestHandler = async (request, response) => {
  const id = requestParam(request, 'id')
  if (!isValidObjectId(id)) {
    fail(response, 404, 'User not found.')
    return
  }
  if (id === request.auth!.userId) {
    fail(response, 409, 'You cannot delete your own account.')
    return
  }
  const user = await User.findById(id).select('role')
  if (!user) {
    fail(response, 404, 'User not found.')
    return
  }
  if (user.role === 'SuperAdmin') {
    fail(response, 409, 'Super Admin accounts cannot be deleted.')
    return
  }
  await User.deleteOne({ _id: id })
  await writeAudit(request, 'ADMIN_USER_DELETED', 'users', { userId: id })
  respond(response, { id }, 'User deleted.')
}

export const sendAdminPasswordReset: RequestHandler = async (request, response) => {
  const id = requestParam(request, 'id')
  if (!isValidObjectId(id)) {
    fail(response, 404, 'User not found.')
    return
  }
  const user = await User.findById(id).select('+passwordResetTokenHash +passwordResetExpires')
  if (!user || user.status !== 'Active') {
    fail(response, 404, 'Active user not found.')
    return
  }
  const token = randomBytes(32).toString('hex')
  user.passwordResetTokenHash = hashToken(token)
  user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000)
  await user.save()
  const resetUrl = new URL('/reset-password', env.FRONTEND_URL)
  resetUrl.searchParams.set('email', user.email)
  resetUrl.searchParams.set('token', token)
  await sendPasswordResetEmail(user.email, resetUrl.toString())
  await writeAudit(request, 'ADMIN_PASSWORD_RESET_SENT', 'users', { userId: id })
  respond(response, null, 'Password reset instructions were sent.')
}

export const listAdminEducators: RequestHandler = async (_request, response) => {
  const educators = await User.find({ role: 'Educator', status: 'Active' })
    .select('name email')
    .sort({ name: 1 })
    .lean()
  respond(
    response,
    educators.map((educator) => ({
      id: String(educator._id),
      name: educator.name,
      email: educator.email,
    })),
    'Educators loaded.',
  )
}

export const listEducatorRequests: RequestHandler = async (request, response) => {
  const query = listQuerySchema
    .extend({ status: z.enum(['Pending', 'Approved', 'Rejected', 'all']).default('Pending') })
    .parse(request.query)
  const filter: Record<string, unknown> = {}
  if (query.status !== 'all') filter.status = query.status
  if (query.search) {
    const matcher = new RegExp(escapedSearch(query.search), 'i')
    filter.$or = [
      { name: matcher },
      { email: matcher },
      { expertise: matcher },
      { company: matcher },
    ]
  }
  const [requests, total] = await Promise.all([
    EducatorRequest.find(filter)
      .populate('user', 'name email role status')
      .sort({ [query.sortBy || 'createdAt']: query.order === 'asc' ? 1 : -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    EducatorRequest.countDocuments(filter),
  ])
  response.json({
    success: true,
    data: requests,
    message: 'Educator applications loaded.',
    meta: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) },
  })
}

export const updateEducatorRequest: RequestHandler = async (request, response) => {
  const id = requestParam(request, 'id')
  if (!isValidObjectId(id)) {
    fail(response, 404, 'Educator application not found.')
    return
  }
  const body = z
    .object({ status: z.enum(['Approved', 'Rejected']) })
    .strict()
    .parse(request.body)
  const educatorRequest = await EducatorRequest.findById(id)
  if (!educatorRequest) {
    fail(response, 404, 'Educator application not found.')
    return
  }
  if (educatorRequest.status !== 'Pending') {
    fail(response, 409, 'This application has already been reviewed.')
    return
  }

  if (body.status === 'Rejected') {
    educatorRequest.status = 'Rejected'
    await educatorRequest.save()
    await writeAudit(request, 'ACCESS_REQUEST_REJECTED', 'educatorRequests', {
      requestId: id,
    })
    respond(response, educatorRequest, 'Educator application rejected.')
    return
  }

  const accountType = educatorRequest.accountType ?? 'Educator'
  let educator = await User.findOne({ email: educatorRequest.email }).select('+refreshTokenHash')
  if (educator && (educator.role === 'Admin' || educator.role === 'SuperAdmin')) {
    fail(response, 409, 'An administrator account cannot be converted to an educator account.')
    return
  }
  const isPendingSignup =
    Boolean(educator) &&
    Boolean(educatorRequest.user && educatorRequest.user.equals(educator!._id)) &&
    educator!.role === 'Student' &&
    educator!.status === 'Inactive'
  if (educator && educator.status !== 'Active' && !isPendingSignup) {
    fail(
      response,
      409,
      'The applicant account is inactive or banned; reactivate it before approval.',
    )
    return
  }

  let isNewUser = false
  let resetUrl: URL | undefined
  if (!educator) {
    const resetToken = randomBytes(32).toString('hex')
    educator = await User.create({
      name: educatorRequest.name,
      email: educatorRequest.email,
      passwordHash: await bcrypt.hash(randomBytes(48).toString('hex'), 12),
      role: accountType,
      status: 'Active',
    })
    educator.passwordResetTokenHash = hashToken(resetToken)
    educator.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000)
    await educator.save()
    resetUrl = new URL('/reset-password', env.FRONTEND_URL)
    resetUrl.searchParams.set('email', educator.email)
    resetUrl.searchParams.set('token', resetToken)
    isNewUser = true
  } else {
    educator.role = accountType
    educator.status = 'Active'
    await educator.save()
  }

  educatorRequest.status = 'Approved'
  educatorRequest.user = educator._id
  await educatorRequest.save()
  await writeAudit(request, 'ACCESS_REQUEST_APPROVED', 'educatorRequests', {
    requestId: id,
    userId: educator.id,
    provisionedAccount: isNewUser,
  })

  const notificationSetting = await SystemSetting.findOne({ key: 'notifications' }).lean()
  if (notificationSetting?.value !== false) {
    await Notification.create({
      user: educator._id,
      title: `${accountType} application approved`,
      body: `Your ${accountType.toLowerCase()} account is ready. Welcome to TechSprout.`,
    })
  }

  let message = `${accountType} application approved.`
  try {
    if (isNewUser && resetUrl) {
      await sendPasswordResetEmail(educator.email, resetUrl.toString())
      message += env.SMTP_HOST
        ? ' A password setup link was emailed.'
        : ' The password setup link was written to the server log because SMTP is not configured.'
    } else {
      const sent = await sendPlatformNotificationEmail(
        educator.email,
        `Your TechSprout ${accountType.toLowerCase()} application was approved`,
        `Your account now has ${accountType} access. Sign in with your existing password.`,
      )
      message += sent
        ? ' An email notification was sent.'
        : ' Email notification was not delivered.'
    }
  } catch (error) {
    console.error('Educator approval email failed:', error)
    message +=
      ' Approval is saved, but email delivery failed; send a password reset from User Management.'
  }
  respond(
    response,
    { request: educatorRequest, educator: { id: educator.id, email: educator.email } },
    message,
  )
}

export const listAdminRecipients: RequestHandler = async (_request, response) => {
  const recipients = await User.find({ status: 'Active' })
    .select('name email')
    .sort({ name: 1 })
    .lean()
  respond(
    response,
    recipients.map((recipient) => ({
      id: String(recipient._id),
      name: recipient.name,
      email: recipient.email,
    })),
    'Certificate recipients loaded.',
  )
}

export const listAdminApplications: RequestHandler = async (request, response) => {
  const query = z
    .object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
      search: z.string().trim().max(100).default(''),
      status: z
        .enum([
          'Applied',
          'Pending',
          'Under Review',
          'Shortlisted',
          'Selected',
          'Interviewed',
          'Offer',
          'Rejected',
          'Hired',
          'Withdrawn',
        ])
        .optional(),
      targetType: z.enum(['internship', 'job']).optional(),
      targetId: z.string().refine(isValidObjectId).optional(),
    })
    .parse(request.query)
  const clauses: Record<string, unknown>[] = []
  if (query.targetType) clauses.push({ targetType: query.targetType })
  if (query.targetId) clauses.push({ target: query.targetId })
  if (query.status) clauses.push({ status: query.status })

  if (request.auth!.role === 'Recruiter') {
    const [internshipIds, jobIds] = await Promise.all([
      query.targetType === 'job'
        ? Promise.resolve([])
        : Internship.distinct('_id', { createdBy: request.auth!.userId }),
      query.targetType === 'internship'
        ? Promise.resolve([])
        : Job.distinct('_id', { createdBy: request.auth!.userId }),
    ])
    clauses.push({
      $or: [
        ...(query.targetType === 'job'
          ? []
          : [{ targetType: 'internship', target: { $in: internshipIds } }]),
        ...(query.targetType === 'internship'
          ? []
          : [{ targetType: 'job', target: { $in: jobIds } }]),
      ],
    })
  }

  if (query.search) {
    const matcher = new RegExp(escapedSearch(query.search), 'i')
    const [userIds, internshipIds, jobIds] = await Promise.all([
      User.distinct('_id', {
        $or: [
          { name: matcher },
          { email: matcher },
          { collegeName: matcher },
          { degree: matcher },
          { skills: matcher },
        ],
      }),
      query.targetType === 'job'
        ? Promise.resolve([])
        : Internship.distinct('_id', {
            ...(query.targetId ? { _id: query.targetId } : {}),
            $or: [{ title: matcher }, { company: matcher }],
          }),
      query.targetType === 'internship'
        ? Promise.resolve([])
        : Job.distinct('_id', {
            ...(query.targetId ? { _id: query.targetId } : {}),
            $or: [{ title: matcher }, { company: matcher }],
          }),
    ])
    clauses.push({
      $or: [
        { user: { $in: userIds } },
        { 'applicantSnapshot.name': matcher },
        { 'applicantSnapshot.email': matcher },
        { 'applicantSnapshot.collegeName': matcher },
        { 'applicantSnapshot.degree': matcher },
        { 'applicantSnapshot.skills': matcher },
        ...(query.targetType === 'job'
          ? []
          : [{ targetType: 'internship', target: { $in: internshipIds } }]),
        ...(query.targetType === 'internship'
          ? []
          : [{ targetType: 'job', target: { $in: jobIds } }]),
      ],
    })
  }

  const filter = clauses.length > 1 ? { $and: clauses } : (clauses[0] ?? {})
  const [items, total] = await Promise.all([
    Application.find(filter)
      .populate({ path: 'user', select: 'name email resumeUrl phone collegeName degree skills' })
      .sort({ appliedAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    Application.countDocuments(filter),
  ])
  const internshipIds = items
    .filter((item) => item.targetType === 'internship')
    .map((item) => item.target)
  const jobIds = items.filter((item) => item.targetType === 'job').map((item) => item.target)
  const [internships, jobs, offerLetters] = await Promise.all([
    Internship.find({ _id: { $in: internshipIds } })
      .select('title company')
      .lean(),
    Job.find({ _id: { $in: jobIds } })
      .select('title company')
      .lean(),
    OfferLetter.find({ application: { $in: items.map((item) => item._id) } })
      .select('application offerLetterId deliveryStatus deliveryError sentAt revokedAt')
      .lean(),
  ])
  const listingMap = new Map(
    [...internships, ...jobs].map((listing) => [
      String(listing._id),
      { title: listing.title, company: listing.company },
    ]),
  )
  const offerLetterMap = new Map(
    offerLetters.map((offerLetter) => [String(offerLetter.application), offerLetter]),
  )
  const data = items.map((item) => ({
    ...item,
    listing: listingMap.get(String(item.target)) ?? null,
    offerLetter: offerLetterMap.get(String(item._id)) ?? null,
  }))
  response.json({
    success: true,
    data,
    meta: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) },
    message: 'Applications loaded.',
  })
}

export const updateAdminApplication: RequestHandler = async (request, response) => {
  const id = requestParam(request, 'id')
  if (!isValidObjectId(id)) {
    fail(response, 404, 'Application not found.')
    return
  }
  const { status } = applicationStatusSchema.parse(request.body)
  const application = await Application.findById(id)
  if (!application) {
    fail(response, 404, 'Application not found.')
    return
  }
  if (request.auth!.role === 'Recruiter') {
    const ownedListing =
      application.targetType === 'internship'
        ? await Internship.exists({
            _id: application.target,
            createdBy: request.auth!.userId,
          })
        : await Job.exists({ _id: application.target, createdBy: request.auth!.userId })
    if (!ownedListing) {
      fail(response, 404, 'Application not found.')
      return
    }
  }
  if (
    application.targetType === 'internship' &&
    status === 'Selected' &&
    !['Admin', 'SuperAdmin'].includes(request.auth!.role)
  ) {
    fail(response, 403, 'Only administrators can issue internship offers.')
    return
  }
  application.status = status
  await application.save()
  await application.populate('user', 'name email')
  const activeInternStatus = ['Selected', 'Hired'].includes(status)
  if (application.targetType === 'internship' && !activeInternStatus) {
    await OfferLetter.updateMany(
      { application: application._id, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } },
    )
    await InternshipTask.updateMany(
      { internship: application.target },
      { $pull: { assignedUsers: application.user } },
    )
  } else if (application.targetType === 'internship' && activeInternStatus) {
    await InternshipTask.updateMany(
      { internship: application.target, status: 'Published' },
      { $addToSet: { assignedUsers: application.user } },
    )
  }
  const listingTitle =
    application.targetType === 'internship'
      ? ((await Internship.findById(application.target).select('title').lean())?.title ??
        'your opportunity')
      : ((await Job.findById(application.target).select('title').lean())?.title ??
        'your opportunity')
  const statusMessage = `Your application for ${listingTitle} is now ${status}.`
  let message = 'Application status updated.'
  if (status === 'Selected' && application.targetType === 'internship') {
    const result = await issueOfferLetterForApplication(id, request.auth!.userId)
    message = result.emailSent
      ? 'Applicant selected and offer letter emailed.'
      : `Applicant selected and offer letter generated, but email delivery failed: ${result.emailError ?? 'SMTP is not configured.'}`
    if (!result.notificationCreated) {
      message += ' The in-app offer notification could not be created.'
    }
    await writeAudit(request, 'OFFER_LETTER_ISSUED', 'offerLetters', {
      applicationId: id,
      offerLetterId: result.offerLetter.offerLetterId,
    })
  } else {
    const delivery = await createReliableNotification(
      String(application.user._id),
      'Application status updated',
      statusMessage,
      'Your TechSprout application status changed',
    )
    if (delivery.emailError && delivery.emailError !== 'Notifications are disabled.') {
      message += ` In-app notification saved; email delivery failed: ${delivery.emailError}`
    }
  }
  await writeAudit(request, 'APPLICATION_STATUS_UPDATED', 'applications', {
    applicationId: id,
    status,
  })
  respond(response, application, message)
}

export const listEventRegistrations: RequestHandler = async (request, response) => {
  const eventId = requestParam(request, 'id')
  if (!isValidObjectId(eventId)) {
    fail(response, 404, 'Event not found.')
    return
  }
  const registrations = await EventRegistration.find({ event: eventId })
    .populate({ path: 'user', select: 'name email' })
    .populate({ path: 'event', select: 'title date' })
    .sort({ registeredAt: -1 })
    .lean()
  respond(response, registrations, 'Event registrations loaded.')
}

export const updateEventAttendance: RequestHandler = async (request, response) => {
  const id = requestParam(request, 'id')
  if (!isValidObjectId(id)) {
    fail(response, 404, 'Event registration not found.')
    return
  }
  const body = z
    .object({ status: z.enum(['Registered', 'Attended', 'Cancelled']) })
    .strict()
    .parse(request.body)
  const registration = await EventRegistration.findByIdAndUpdate(
    id,
    { $set: { status: body.status } },
    { new: true },
  )
  if (!registration) {
    fail(response, 404, 'Event registration not found.')
    return
  }
  await writeAudit(request, 'EVENT_REGISTRATION_UPDATED', 'registrations', {
    registrationId: id,
    status: body.status,
  })
  respond(response, registration, 'Event registration updated.')
}

export const getAdminDashboard: RequestHandler = async (_request, response) => {
  const now = new Date()
  const firstMonth = new Date(now.getFullYear(), now.getMonth() - 5, 1)
  const [
    totalUsers,
    students,
    educators,
    admins,
    interns,
    internships,
    courses,
    events,
    jobs,
    applications,
    enrollments,
    registrations,
    growthRows,
    recentActivity,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'Student' }),
    User.countDocuments({ role: 'Educator' }),
    User.countDocuments({ role: 'Admin' }),
    Application.countDocuments({ targetType: 'internship', status: 'Hired' }),
    Internship.countDocuments(),
    Course.countDocuments(),
    TechEvent.countDocuments(),
    Job.countDocuments(),
    Application.countDocuments(),
    Enrollment.aggregate([{ $group: { _id: null, avg: { $avg: '$progress' } } }]),
    EventRegistration.countDocuments({ status: { $ne: 'Cancelled' } }),
    User.aggregate([
      { $match: { createdAt: { $gte: firstMonth } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          users: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    AuditLog.find().sort({ timestamp: -1 }).limit(8).populate('actor', 'name').lean(),
  ])
  const growthMap = new Map(growthRows.map((row) => [row._id, row.users]))
  const userGrowth = Array.from({ length: 6 }, (_value, index) => {
    const month = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1)
    const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`
    return {
      month: new Intl.DateTimeFormat('en', { month: 'short' }).format(month),
      users: growthMap.get(key) ?? 0,
    }
  })
  const completion = Math.round(enrollments[0]?.avg ?? 0)
  respond(
    response,
    {
      kpis: { totalUsers, students, interns, educators },
      userGrowth,
      platformStats: [
        { name: 'Course progress', value: completion },
        { name: 'Remaining', value: 100 - completion },
      ],
      counts: { internships, courses, events, jobs, applications, registrations, admins },
      recentActivity,
    },
    'Admin dashboard loaded.',
  )
}

export const getAdminReports: RequestHandler = async (request, response) => {
  const range = z
    .object({
      from: z.coerce.date().optional(),
      to: z.coerce.date().optional(),
    })
    .parse(request.query)
  if (range.from && range.to && range.from > range.to) {
    fail(response, 400, 'The report start date must be before its end date.')
    return
  }
  const dateFilter = {
    ...(range.from || range.to
      ? {
          createdAt: {
            ...(range.from ? { $gte: range.from } : {}),
            ...(range.to ? { $lte: range.to } : {}),
          },
        }
      : {}),
  }
  const [users, events, registrations, attended, courses, enrollments, revenue, growth] =
    await Promise.all([
      User.countDocuments(dateFilter),
      TechEvent.countDocuments(),
      EventRegistration.countDocuments({
        ...(range.from || range.to
          ? {
              registeredAt: {
                ...(range.from ? { $gte: range.from } : {}),
                ...(range.to ? { $lte: range.to } : {}),
              },
            }
          : {}),
      }),
      EventRegistration.countDocuments({ status: 'Attended' }),
      Course.countDocuments(),
      Enrollment.countDocuments(),
      Course.aggregate([
        { $match: { status: 'Active' } },
        { $group: { _id: null, amount: { $sum: { $multiply: ['$price', '$studentsCount'] } } } },
      ]),
      User.aggregate([
        ...(range.from || range.to ? [{ $match: dateFilter }] : []),
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            users: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ])
  const registrationRows = await EventRegistration.aggregate([
    ...(range.from || range.to
      ? [
          {
            $match: {
              ...(range.from || range.to
                ? {
                    registeredAt: {
                      ...(range.from ? { $gte: range.from } : {}),
                      ...(range.to ? { $lte: range.to } : {}),
                    },
                  }
                : {}),
            },
          },
        ]
      : []),
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$registeredAt' } },
        registrations: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ])
  respond(
    response,
    {
      metrics: {
        users,
        events,
        registrations,
        participationRate: registrations ? Math.round((attended / registrations) * 100) : 0,
        courses,
        enrollments,
        estimatedRevenue: revenue[0]?.amount ?? 0,
      },
      userGrowth: growth,
      registrations: registrationRows,
    },
    'Reports loaded.',
  )
}

const settingDefaults: Record<string, unknown> = {
  jobsModule: true,
  eventsModule: true,
  notifications: true,
  allowRegistrations: true,
  studentPortalEnabled: true,
  educatorPortalEnabled: true,
  recruiterPortalEnabled: true,
  maintenanceMode: false,
  navigation: navigationDefaults,
  siteName: 'TechSprout',
  contactEmail: 'hello@techsprout.in',
}

async function loadAdminSettings() {
  const values = await SystemSetting.find({ key: { $in: Object.keys(settingDefaults) } }).lean()
  const settings = { ...settingDefaults }
  values.forEach(({ key, value }) => {
    settings[key] = value
  })
  settings.navigation = normalizeNavigationSettings(settings.navigation)
  return settings
}

export const getAdminSettings: RequestHandler = async (_request, response) => {
  respond(response, await loadAdminSettings(), 'Platform settings loaded.')
}

export const updateAdminSettings: RequestHandler = async (request, response) => {
  const body = settingsSchema.parse(request.body)
  if (body.navigation) {
    const currentNavigation = normalizeNavigationSettings(
      (await SystemSetting.findOne({ key: 'navigation' }).lean())?.value,
    )
    body.navigation = { ...currentNavigation, ...body.navigation }
  }
  await Promise.all(
    Object.entries(body).map(([key, value]) =>
      SystemSetting.updateOne({ key }, { $set: { value } }, { upsert: true }),
    ),
  )
  await writeAudit(request, 'PLATFORM_SETTINGS_UPDATED', 'settings', body)
  respond(response, await loadAdminSettings(), 'Platform settings updated.')
}

export const sendSmtpTest: RequestHandler = async (_request, response) => {
  const recipient = await SystemSetting.findOne({ key: 'contactEmail' }).lean()
  const address = typeof recipient?.value === 'string' ? recipient.value : 'hello@techsprout.in'
  try {
    const sent = await sendPlatformNotificationEmail(
      address,
      'TechSprout SMTP test',
      'This test confirms the configured TechSprout email transport is reachable.',
    )
    if (!sent) {
      fail(response, 503, 'SMTP test was not sent. Configure SMTP and enable notifications.')
      return
    }
    respond(response, null, `SMTP test email sent to ${address}.`)
  } catch (error) {
    console.error('SMTP test email failed:', error)
    fail(response, 503, 'SMTP test failed. Check the server email configuration.')
  }
}
