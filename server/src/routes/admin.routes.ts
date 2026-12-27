import { Router } from 'express'
import { requireAdminResourcePermission } from '../controllers/admin.controller.js'
import { requireAdminResourceNavigation, requireNavigation } from '../config/navigation.js'
import {
  createAdminResource,
  createAdminUser,
  deleteAdminResource,
  deleteAdminUser,
  getAdminDashboard,
  getAdminReports,
  getAdminSettings,
  listEducatorRequests,
  listAdminApplications,
  listAdminEducators,
  listAdminRecipients,
  listAdminResource,
  listAdminUsers,
  listEventRegistrations,
  sendAdminPasswordReset,
  sendSmtpTest,
  updateAdminApplication,
  updateAdminResource,
  updateAdminSettings,
  updateEducatorRequest,
  updateAdminUser,
  updateEventAttendance,
} from '../controllers/admin.controller.js'
import { authenticate, authorizeRoles, requirePermission } from '../middleware/auth.js'

const router = Router()
router.use('/admin', authenticate, authorizeRoles('Admin', 'SuperAdmin', 'Recruiter'))

router.get(
  '/admin/dashboard',
  requireNavigation('adminDashboard'),
  requirePermission('reports', 'read'),
  getAdminDashboard,
)
router.get(
  '/admin/reports',
  requireNavigation('adminReports'),
  requirePermission('reports', 'read'),
  getAdminReports,
)
router.get(
  '/admin/educators',
  requireNavigation('adminCourses'),
  requirePermission('courses', 'read'),
  listAdminEducators,
)
router.get(
  '/admin/educator-requests',
  requireNavigation('adminEducatorRequests'),
  requirePermission('educatorRequests', 'read'),
  listEducatorRequests,
)
router.patch(
  '/admin/educator-requests/:id',
  requireNavigation('adminEducatorRequests'),
  requirePermission('educatorRequests', 'update'),
  updateEducatorRequest,
)
router.get(
  '/admin/recipients',
  requireNavigation('adminCertificates'),
  requirePermission('certificates', 'create'),
  listAdminRecipients,
)

router.get(
  '/admin/resources/:resource',
  requireAdminResourceNavigation,
  requireAdminResourcePermission('read'),
  listAdminResource,
)
router.post(
  '/admin/resources/:resource',
  requireAdminResourceNavigation,
  requireAdminResourcePermission('create'),
  createAdminResource,
)
router.patch(
  '/admin/resources/:resource/:id',
  requireAdminResourceNavigation,
  requireAdminResourcePermission('update'),
  updateAdminResource,
)
router.delete(
  '/admin/resources/:resource/:id',
  requireAdminResourceNavigation,
  requireAdminResourcePermission('delete'),
  deleteAdminResource,
)

router.get(
  '/admin/applications',
  requireNavigation('adminApplications'),
  requirePermission('applications', 'read'),
  listAdminApplications,
)
router.patch(
  '/admin/applications/:id',
  requireNavigation('adminApplications'),
  requirePermission('applications', 'update'),
  updateAdminApplication,
)
router.get(
  '/admin/events/:id/registrations',
  requireNavigation('adminEvents'),
  requirePermission('registrations', 'read'),
  listEventRegistrations,
)
router.patch(
  '/admin/registrations/:id',
  requireNavigation('adminEvents'),
  requirePermission('registrations', 'update'),
  updateEventAttendance,
)

router.get(
  '/admin/users',
  authorizeRoles('SuperAdmin'),
  requireNavigation('adminUsers'),
  listAdminUsers,
)
router.post(
  '/admin/users',
  authorizeRoles('SuperAdmin'),
  requireNavigation('adminUsers'),
  createAdminUser,
)
router.patch(
  '/admin/users/:id',
  authorizeRoles('SuperAdmin'),
  requireNavigation('adminUsers'),
  updateAdminUser,
)
router.delete(
  '/admin/users/:id',
  authorizeRoles('SuperAdmin'),
  requireNavigation('adminUsers'),
  deleteAdminUser,
)
router.post(
  '/admin/users/:id/password-reset',
  authorizeRoles('SuperAdmin'),
  requireNavigation('adminUsers'),
  sendAdminPasswordReset,
)

router.get('/admin/settings', authorizeRoles('SuperAdmin'), getAdminSettings)
router.patch('/admin/settings', authorizeRoles('SuperAdmin'), updateAdminSettings)
router.post('/admin/settings/test-smtp', authorizeRoles('SuperAdmin'), sendSmtpTest)

export default router
