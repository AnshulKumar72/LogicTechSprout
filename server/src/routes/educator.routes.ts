import { Router } from 'express'
import { requireNavigation } from '../config/navigation.js'
import {
  createEducatorCourse,
  createEducatorQuiz,
  createEducatorWorkshop,
  deleteEducatorCourse,
  deleteEducatorQuiz,
  deleteEducatorWorkshop,
  getEducatorDashboard,
  getEducatorEarnings,
  listEducatorCourses,
  listEducatorQuizzes,
  listEducatorStudents,
  listEducatorWorkshops,
  updateEducatorCourse,
  updateEducatorQuiz,
  updateEducatorWorkshop,
} from '../controllers/educator.controller.js'
import { authenticate, authorizeRoles, requirePermission } from '../middleware/auth.js'

const router = Router()
router.use('/educator', authenticate, authorizeRoles('Educator'))

router.get(
  '/educator/dashboard',
  requireNavigation('educatorDashboard'),
  requirePermission('courses', 'read'),
  getEducatorDashboard,
)
router.get(
  '/educator/courses',
  requireNavigation('educatorCourses'),
  requirePermission('courses', 'read'),
  listEducatorCourses,
)
router.post(
  '/educator/courses',
  requireNavigation('educatorCourses'),
  requirePermission('courses', 'create'),
  createEducatorCourse,
)
router.patch(
  '/educator/courses/:id',
  requireNavigation('educatorCourses'),
  requirePermission('courses', 'update'),
  updateEducatorCourse,
)
router.delete(
  '/educator/courses/:id',
  requireNavigation('educatorCourses'),
  requirePermission('courses', 'delete'),
  deleteEducatorCourse,
)

router.get(
  '/educator/workshops',
  requireNavigation('educatorWorkshops'),
  requirePermission('events', 'read'),
  listEducatorWorkshops,
)
router.post(
  '/educator/workshops',
  requireNavigation('educatorWorkshops'),
  requirePermission('events', 'create'),
  createEducatorWorkshop,
)
router.patch(
  '/educator/workshops/:id',
  requireNavigation('educatorWorkshops'),
  requirePermission('events', 'update'),
  updateEducatorWorkshop,
)
router.delete(
  '/educator/workshops/:id',
  requireNavigation('educatorWorkshops'),
  requirePermission('events', 'delete'),
  deleteEducatorWorkshop,
)

router.get(
  '/educator/quizzes',
  requireNavigation('educatorQuizzes'),
  requirePermission('quizzes', 'read'),
  listEducatorQuizzes,
)
router.post(
  '/educator/quizzes',
  requireNavigation('educatorQuizzes'),
  requirePermission('quizzes', 'create'),
  createEducatorQuiz,
)
router.patch(
  '/educator/quizzes/:id',
  requireNavigation('educatorQuizzes'),
  requirePermission('quizzes', 'update'),
  updateEducatorQuiz,
)
router.delete(
  '/educator/quizzes/:id',
  requireNavigation('educatorQuizzes'),
  requirePermission('quizzes', 'delete'),
  deleteEducatorQuiz,
)

router.get(
  '/educator/students',
  requireNavigation('educatorStudents'),
  requirePermission('enrollments', 'read'),
  listEducatorStudents,
)
router.get(
  '/educator/earnings',
  requireNavigation('educatorEarnings'),
  requirePermission('courses', 'read'),
  getEducatorEarnings,
)

export default router
