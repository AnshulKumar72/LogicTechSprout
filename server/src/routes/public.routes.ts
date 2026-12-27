import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import {
  requireAnyNavigation,
  requireApplicationNavigation,
  requireNavigation,
} from '../config/navigation.js'
import { authenticate, authorizeRoles } from '../middleware/auth.js'
import {
  applyToListing,
  completeCourseLesson,
  enrollInCourse,
  getCourse,
  getCourseEnrollment,
  getEvent,
  getInternship,
  getJob,
  getPublicSettings,
  getPublicStats,
  listCourses,
  listEvents,
  listInternships,
  listJobs,
  registerForEvent,
  submitContactMessage,
  submitEducatorRequest,
  submitServiceInquiry,
} from '../controllers/public.controller.js'

const router = Router()
const formRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 6,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, data: null, message: 'Too many form submissions. Try again later.' },
})

router.get('/public/settings', getPublicSettings)
router.get('/public/stats', requireNavigation('publicHome'), getPublicStats)
router.get('/internships', requireNavigation('publicInternships'), listInternships)
router.get('/internships/:id', requireNavigation('publicInternships'), getInternship)
router.get('/jobs', requireNavigation('publicJobs'), listJobs)
router.get('/jobs/:id', requireNavigation('publicJobs'), getJob)
router.get('/courses', requireNavigation('publicCourses'), listCourses)
router.get('/courses/:id', requireAnyNavigation(['publicCourses', 'studentCourses']), getCourse)
router.get('/events', requireNavigation('publicEvents'), listEvents)
router.get('/events/:id', requireNavigation('publicEvents'), getEvent)
router.post(
  '/applications',
  authenticate,
  authorizeRoles('Student'),
  requireApplicationNavigation,
  applyToListing,
)
router.post(
  '/enrollments',
  authenticate,
  authorizeRoles('Student'),
  requireNavigation('studentCourses'),
  enrollInCourse,
)
router.get(
  '/enrollments/:courseId',
  authenticate,
  authorizeRoles('Student'),
  requireNavigation('studentCourses'),
  getCourseEnrollment,
)
router.patch(
  '/enrollments/:courseId/lessons',
  authenticate,
  authorizeRoles('Student'),
  requireNavigation('studentCourses'),
  completeCourseLesson,
)
router.post(
  '/events/:id/register',
  authenticate,
  authorizeRoles('Student'),
  requireNavigation('publicEvents'),
  registerForEvent,
)
router.post('/contact', formRateLimit, requireNavigation('publicContact'), submitContactMessage)
router.post('/inquiries', formRateLimit, requireNavigation('publicServices'), submitServiceInquiry)
router.post(
  '/educator-requests',
  formRateLimit,
  requireNavigation('publicEducator'),
  submitEducatorRequest,
)

export default router
