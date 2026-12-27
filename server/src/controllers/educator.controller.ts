import type { Request, RequestHandler } from 'express'
import { isValidObjectId, Types, type QueryFilter } from 'mongoose'
import { z } from 'zod'
import {
  Attempt,
  Course,
  Enrollment,
  EventRegistration,
  Quiz,
  SystemSetting,
  TechEvent,
  User,
} from '../models/index.js'
import type { QuizShape } from '../models/assessment.model.js'

const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().trim().max(100).default(''),
  status: z.string().trim().max(30).optional(),
  sortBy: z.enum(['title', 'name', 'status', 'date', 'updatedAt', 'enrolledAt']).optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
})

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

const courseSchema = z
  .object({
    title: z.string().trim().min(2).max(180),
    description: z.string().trim().min(10).max(10000),
    category: z.string().trim().min(2).max(100),
    level: z.enum(['Beginner', 'Intermediate', 'Expert']),
    price: z.number().min(0).max(1_000_000),
    thumbnail: z.string().trim().max(2048).optional().or(z.literal('')),
    modules: z.array(moduleSchema).max(100).default([]),
    status: z.enum(['Draft', 'Pending']).default('Pending'),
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
    status: z.enum(['Open', 'Closed', 'Upcoming', 'Draft']).default('Draft'),
  })
  .strict()

const questionSchema = z
  .object({
    text: z.string().trim().min(3).max(1000),
    options: z.array(z.string().trim().min(1).max(500)).length(4),
    correctIndex: z.number().int().min(0).max(3),
    explanation: z.string().trim().max(2000).default(''),
  })
  .strict()

const quizSchema = z
  .object({
    name: z.string().trim().min(2).max(180),
    course: z.string().refine(isValidObjectId, 'Choose a valid course.').optional(),
    questions: z.array(questionSchema).min(1).max(200),
    status: z.enum(['Draft', 'Published']).default('Draft'),
    timeLimit: z.number().int().min(1).max(600),
    maxAttempts: z.number().int().min(0).max(100).default(0),
  })
  .strict()

function escapedSearch(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function query(request: Request) {
  return pageSchema.parse(request.query)
}

function respond(
  response: Parameters<RequestHandler>[1],
  data: unknown,
  message: string,
  status = 200,
) {
  response.status(status).json({ success: true, data, message })
}

function sendPage(
  response: Parameters<RequestHandler>[1],
  data: unknown[],
  total: number,
  page: number,
  limit: number,
  message: string,
) {
  response.json({
    success: true,
    data,
    message,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  })
}

function userId(request: Request) {
  return new Types.ObjectId(request.auth!.userId)
}

async function ownedCourseIds(instructor: Types.ObjectId) {
  const courses = await Course.find({ instructor }).select('_id').lean()
  return courses.map((course) => course._id)
}

async function ownedQuizFilter(instructor: Types.ObjectId): Promise<QueryFilter<QuizShape>> {
  const courseIds = await ownedCourseIds(instructor)
  return {
    $or: [{ createdBy: instructor }, { course: { $in: courseIds } }],
  }
}

async function validateCourseOwnership(courseId: string | undefined, instructor: Types.ObjectId) {
  if (!courseId) return true
  return Boolean(await Course.exists({ _id: courseId, instructor }))
}

async function eventsModuleEnabled() {
  const setting = await SystemSetting.findOne({ key: 'eventsModule' }).lean()
  return setting?.value !== false
}

function eventsDisabled(response: Parameters<RequestHandler>[1]) {
  response.status(404).json({
    success: false,
    data: null,
    message: 'The events module is disabled.',
  })
}

export const getEducatorDashboard: RequestHandler = async (request, response) => {
  const instructor = userId(request)
  const courses = await Course.find({ instructor }).select('_id title status').lean()
  const courseIds = courses.map((course) => course._id)
  const events = await TechEvent.find({ createdBy: instructor }).select('_id').lean()
  const eventIds = events.map((event) => event._id)
  const quizFilter = await ownedQuizFilter(instructor)
  const quizzes = await Quiz.find(quizFilter).select('_id').lean()
  const quizIds = quizzes.map((quiz) => quiz._id)
  const [
    studentIds,
    workshopCount,
    quizCount,
    enrollmentRows,
    recentEnrollments,
    recentAttempts,
    recentRegistrations,
  ] = await Promise.all([
    Enrollment.distinct('user', { course: { $in: courseIds } }),
    TechEvent.countDocuments({ createdBy: instructor }),
    Quiz.countDocuments(quizFilter),
    Course.aggregate([
      { $match: { instructor } },
      {
        $lookup: {
          from: Enrollment.collection.name,
          localField: '_id',
          foreignField: 'course',
          as: 'enrollments',
        },
      },
      {
        $project: {
          title: 1,
          price: 1,
          status: 1,
          students: { $size: '$enrollments' },
          estimatedRevenue: { $multiply: ['$price', { $size: '$enrollments' }] },
        },
      },
    ]),
    Enrollment.find({ course: { $in: courseIds } })
      .sort({ enrolledAt: -1 })
      .limit(5)
      .populate('user', 'name')
      .populate('course', 'title')
      .lean(),
    Attempt.find({ targetType: 'Quiz', targetId: { $in: quizIds }, submittedAt: { $exists: true } })
      .sort({ submittedAt: -1 })
      .limit(5)
      .populate('user', 'name')
      .lean(),
    EventRegistration.find({ event: { $in: eventIds } })
      .sort({ registeredAt: -1 })
      .limit(5)
      .populate('user', 'name')
      .populate('event', 'title')
      .lean(),
  ])
  const activities = [
    ...recentEnrollments.map((entry) => ({
      type: 'enrollment',
      title: 'New course enrollment',
      person: label(entry.user, 'name'),
      item: label(entry.course, 'title'),
      occurredAt: entry.enrolledAt,
    })),
    ...recentAttempts.map((entry) => ({
      type: 'quiz',
      title: 'Quiz submitted',
      person: label(entry.user, 'name'),
      item: 'Course quiz',
      occurredAt: entry.submittedAt ?? entry.startedAt,
    })),
    ...recentRegistrations.map((entry) => ({
      type: 'event',
      title: 'Workshop registration',
      person: label(entry.user, 'name'),
      item: label(entry.event, 'title'),
      occurredAt: entry.registeredAt,
    })),
  ]
    .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())
    .slice(0, 8)
  const estimatedRevenue = enrollmentRows.reduce(
    (total, course) => total + Number(course.estimatedRevenue ?? 0),
    0,
  )

  respond(
    response,
    {
      stats: {
        courses: courses.length,
        students: studentIds.length,
        workshops: workshopCount,
        quizzes: quizCount,
        estimatedRevenue,
      },
      courses,
      revenueByCourse: enrollmentRows,
      recentActivity: activities,
    },
    'Educator dashboard loaded.',
  )
}

function label(value: unknown, property: string) {
  if (value && typeof value === 'object' && property in value) {
    return String((value as Record<string, unknown>)[property] ?? '')
  }
  return ''
}

export const listEducatorCourses: RequestHandler = async (request, response) => {
  const options = query(request)
  const instructor = userId(request)
  const filter: Record<string, unknown> = { instructor }
  if (options.status && options.status !== 'all') filter.status = options.status
  if (options.search) filter.title = new RegExp(escapedSearch(options.search), 'i')
  const sortBy = options.sortBy === 'status' ? 'status' : options.sortBy === 'title' ? 'title' : 'updatedAt'
  const [data, total] = await Promise.all([
    Course.find(filter)
      .sort({ [sortBy]: options.order === 'asc' ? 1 : -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .lean(),
    Course.countDocuments(filter),
  ])
  sendPage(response, data, total, options.page, options.limit, 'Your courses loaded.')
}

export const createEducatorCourse: RequestHandler = async (request, response) => {
  const body = courseSchema.parse(request.body)
  const course = await Course.create({ ...body, instructor: userId(request) })
  respond(response, course, 'Course submitted for review.', 201)
}

export const updateEducatorCourse: RequestHandler = async (request, response) => {
  const id = String(request.params.id ?? '')
  if (!isValidObjectId(id)) {
    response.status(404).json({ success: false, data: null, message: 'Course not found.' })
    return
  }
  const updates = courseSchema.partial().parse(request.body)
  const course = await Course.findOneAndUpdate(
    { _id: id, instructor: userId(request) },
    { $set: updates },
    { new: true, runValidators: true },
  )
  if (!course) {
    response.status(404).json({ success: false, data: null, message: 'Course not found.' })
    return
  }
  respond(response, course, 'Course updated.')
}

export const deleteEducatorCourse: RequestHandler = async (request, response) => {
  const id = String(request.params.id ?? '')
  if (!isValidObjectId(id)) {
    response.status(404).json({ success: false, data: null, message: 'Course not found.' })
    return
  }
  const course = await Course.findOne({ _id: id, instructor: userId(request) }).select('_id')
  if (!course) {
    response.status(404).json({ success: false, data: null, message: 'Course not found.' })
    return
  }
  if (await Enrollment.exists({ course: id })) {
    response.status(409).json({
      success: false,
      data: null,
      message: 'A course with enrolled students cannot be deleted.',
    })
    return
  }
  await course.deleteOne()
  respond(response, { id }, 'Course deleted.')
}

export const listEducatorWorkshops: RequestHandler = async (request, response) => {
  if (!(await eventsModuleEnabled())) {
    eventsDisabled(response)
    return
  }
  const options = query(request)
  const filter: Record<string, unknown> = { createdBy: userId(request) }
  if (options.status && options.status !== 'all') filter.status = options.status
  if (options.search) filter.title = new RegExp(escapedSearch(options.search), 'i')
  const sortBy =
    options.sortBy === 'title' ? 'title' : options.sortBy === 'status' ? 'status' : 'date'
  const [data, total] = await Promise.all([
    TechEvent.find(filter)
      .sort({ [sortBy]: options.order === 'asc' ? 1 : -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .lean(),
    TechEvent.countDocuments(filter),
  ])
  sendPage(response, data, total, options.page, options.limit, 'Your workshops loaded.')
}

export const createEducatorWorkshop: RequestHandler = async (request, response) => {
  if (!(await eventsModuleEnabled())) {
    eventsDisabled(response)
    return
  }
  const body = eventSchema.parse(request.body)
  const event = await TechEvent.create({ ...body, createdBy: userId(request) })
  respond(response, event, 'Workshop created.', 201)
}

export const updateEducatorWorkshop: RequestHandler = async (request, response) => {
  if (!(await eventsModuleEnabled())) {
    eventsDisabled(response)
    return
  }
  const id = String(request.params.id ?? '')
  if (!isValidObjectId(id)) {
    response.status(404).json({ success: false, data: null, message: 'Workshop not found.' })
    return
  }
  const updates = eventSchema.partial().parse(request.body)
  const event = await TechEvent.findOneAndUpdate(
    { _id: id, createdBy: userId(request) },
    { $set: updates },
    { new: true, runValidators: true },
  )
  if (!event) {
    response.status(404).json({ success: false, data: null, message: 'Workshop not found.' })
    return
  }
  respond(response, event, 'Workshop updated.')
}

export const deleteEducatorWorkshop: RequestHandler = async (request, response) => {
  if (!(await eventsModuleEnabled())) {
    eventsDisabled(response)
    return
  }
  const id = String(request.params.id ?? '')
  if (!isValidObjectId(id)) {
    response.status(404).json({ success: false, data: null, message: 'Workshop not found.' })
    return
  }
  const event = await TechEvent.findOne({ _id: id, createdBy: userId(request) }).select('_id')
  if (!event) {
    response.status(404).json({ success: false, data: null, message: 'Workshop not found.' })
    return
  }
  if (await EventRegistration.exists({ event: id, status: { $ne: 'Cancelled' } })) {
    response.status(409).json({
      success: false,
      data: null,
      message: 'A workshop with active registrations cannot be deleted.',
    })
    return
  }
  await event.deleteOne()
  respond(response, { id }, 'Workshop deleted.')
}

export const listEducatorQuizzes: RequestHandler = async (request, response) => {
  const options = query(request)
  const filter = await ownedQuizFilter(userId(request))
  if (options.status && options.status !== 'all') {
    Object.assign(filter, { status: options.status })
  }
  if (options.search) Object.assign(filter, { name: new RegExp(escapedSearch(options.search), 'i') })
  const sortBy = options.sortBy === 'name' ? 'name' : options.sortBy === 'status' ? 'status' : 'updatedAt'
  const [data, total] = await Promise.all([
    Quiz.find(filter)
      .sort({ [sortBy]: options.order === 'asc' ? 1 : -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .lean(),
    Quiz.countDocuments(filter),
  ])
  sendPage(response, data, total, options.page, options.limit, 'Your quizzes loaded.')
}

export const createEducatorQuiz: RequestHandler = async (request, response) => {
  const body = quizSchema.parse(request.body)
  if (!(await validateCourseOwnership(body.course, userId(request)))) {
    response.status(403).json({ success: false, data: null, message: 'Choose one of your courses.' })
    return
  }
  const quiz = await Quiz.create({
    ...body,
    ...(body.course ? { course: body.course } : {}),
    createdBy: userId(request),
  })
  respond(response, quiz, 'Quiz created.', 201)
}

export const updateEducatorQuiz: RequestHandler = async (request, response) => {
  const id = String(request.params.id ?? '')
  if (!isValidObjectId(id)) {
    response.status(404).json({ success: false, data: null, message: 'Quiz not found.' })
    return
  }
  const body = quizSchema.partial().parse(request.body)
  if (!(await validateCourseOwnership(body.course, userId(request)))) {
    response.status(403).json({ success: false, data: null, message: 'Choose one of your courses.' })
    return
  }
  const filter = await ownedQuizFilter(userId(request))
  const quiz = await Quiz.findOneAndUpdate(
    { _id: id, ...filter },
    { $set: body },
    { new: true, runValidators: true },
  )
  if (!quiz) {
    response.status(404).json({ success: false, data: null, message: 'Quiz not found.' })
    return
  }
  respond(response, quiz, 'Quiz updated.')
}

export const deleteEducatorQuiz: RequestHandler = async (request, response) => {
  const id = String(request.params.id ?? '')
  if (!isValidObjectId(id)) {
    response.status(404).json({ success: false, data: null, message: 'Quiz not found.' })
    return
  }
  const filter = await ownedQuizFilter(userId(request))
  if (await Attempt.exists({ targetType: 'Quiz', targetId: id })) {
    response.status(409).json({
      success: false,
      data: null,
      message: 'A quiz with learner attempts cannot be deleted.',
    })
    return
  }
  const quiz = await Quiz.findOneAndDelete({ _id: id, ...filter })
  if (!quiz) {
    response.status(404).json({ success: false, data: null, message: 'Quiz not found.' })
    return
  }
  respond(response, { id }, 'Quiz deleted.')
}

export const listEducatorStudents: RequestHandler = async (request, response) => {
  const options = query(request)
  const instructor = userId(request)
  const courseIds = await ownedCourseIds(instructor)
  const filter: Record<string, unknown> = { course: { $in: courseIds } }
  if (options.search) {
    const matcher = new RegExp(escapedSearch(options.search), 'i')
    const matchingUsers = await User.distinct('_id', { $or: [{ name: matcher }, { email: matcher }] })
    filter.user = { $in: matchingUsers }
  }
  const [data, total] = await Promise.all([
    Enrollment.find(filter)
      .sort({ enrolledAt: options.order === 'asc' ? 1 : -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .populate('user', 'name email avatar')
      .populate('course', 'title')
      .lean(),
    Enrollment.countDocuments(filter),
  ])
  sendPage(response, data, total, options.page, options.limit, 'Your students loaded.')
}

export const getEducatorEarnings: RequestHandler = async (request, response) => {
  const courses = await Course.aggregate([
    { $match: { instructor: userId(request) } },
    {
      $lookup: {
        from: Enrollment.collection.name,
        localField: '_id',
        foreignField: 'course',
        as: 'enrollments',
      },
    },
    {
      $project: {
        title: 1,
        price: 1,
        status: 1,
        students: { $size: '$enrollments' },
        estimatedRevenue: { $multiply: ['$price', { $size: '$enrollments' }] },
      },
    },
    { $sort: { estimatedRevenue: -1, title: 1 } },
  ])
  const estimatedRevenue = courses.reduce(
    (total, course) => total + Number(course.estimatedRevenue ?? 0),
    0,
  )
  const paidEnrollments = courses.reduce(
    (total, course) => total + (Number(course.price) > 0 ? Number(course.students) : 0),
    0,
  )
  respond(
    response,
    { estimatedRevenue, paidEnrollments, currency: 'INR', courses },
    'Estimated course earnings loaded.',
  )
}
