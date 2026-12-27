import { Router } from 'express'
import { authenticate, authorizeRoles } from '../middleware/auth.js'
import {
  cancelStudentEvent,
  changeStudentPassword,
  getStudentDashboard,
  getStudentProfile,
  listStudentApplications,
  listStudentCourses,
  listStudentCertificates,
  listStudentEvents,
  updateStudentProfile,
  withdrawStudentApplication,
} from '../controllers/student.controller.js'
import {
  InternshipSubmission,
  InternshipTask,
  Notification,
  OfferLetter,
} from '../models/index.js'
import {
  requireNavigation,
  requireNotificationsEnabled,
  requireStudentApplicationsNavigation,
} from '../config/navigation.js'

const router = Router()
router.use(authenticate, authorizeRoles('Student'))

router.get('/dashboard', requireNavigation('studentDashboard'), getStudentDashboard)
router.get('/applications', requireStudentApplicationsNavigation, listStudentApplications)
router.get('/courses', requireNavigation('studentCourses'), listStudentCourses)
router.delete(
  '/applications/:id',
  requireNavigation('studentApplications'),
  withdrawStudentApplication,
)
router.get('/events', requireNavigation('studentEvents'), listStudentEvents)
router.delete('/events/registrations/:id', requireNavigation('studentEvents'), cancelStudentEvent)
router.get('/certificates', requireNavigation('studentCertificates'), listStudentCertificates)
router.get('/offer-letters', requireNavigation('studentOfferLetters'), async (request, response) => {
  const offerLetters = await OfferLetter.find({
    user: request.auth!.userId,
    revokedAt: { $exists: false },
  })
    .select('offerLetterId internship deliveryStatus sentAt createdAt')
    .populate({ path: 'internship', select: 'title company category duration startDate endDate' })
    .sort({ createdAt: -1 })
    .lean()
  response.json({
    success: true,
    data: offerLetters,
    message: 'Your offer letters loaded.',
  })
})
router.get('/internship-tasks', requireNavigation('studentTasks'), async (request, response) => {
  const tasks = await InternshipTask.find({
    assignedUsers: request.auth!.userId,
  })
    .select('-assignedUsers -createdBy')
    .populate({ path: 'internship', select: 'title company' })
    .sort({ dueAt: 1 })
    .lean()
  const submissions = await InternshipSubmission.find({
    user: request.auth!.userId,
    task: { $in: tasks.map(({ _id }) => _id) },
  })
    .select('-attachment.fileName')
    .lean()
  const submissionByTask = new Map(submissions.map((submission) => [String(submission.task), submission]))
  response.json({
    success: true,
    data: tasks.map((task) => {
      const submission = submissionByTask.get(String(task._id))
      return {
        ...task,
        attachment: task.attachment
          ? {
              originalName: task.attachment.originalName,
              size: task.attachment.size,
            }
          : undefined,
        submission: submission
          ? {
              ...submission,
              attachment: submission.attachment
                ? {
                    originalName: submission.attachment.originalName,
                    contentType: submission.attachment.contentType,
                    size: submission.attachment.size,
                  }
                : undefined,
            }
          : null,
      }
    }),
    message: 'Your internship tasks loaded.',
  })
})
router.get('/profile', requireNavigation('studentProfile'), getStudentProfile)
router.patch('/profile', requireNavigation('studentProfile'), updateStudentProfile)
router.post('/profile/password', requireNavigation('studentProfile'), changeStudentPassword)
router.get('/notifications', requireNotificationsEnabled, async (request, response) => {
  const notifications = await Notification.find({ user: request.auth!.userId })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean()
  response.json({ success: true, data: notifications, message: 'Notifications loaded.' })
})
router.patch('/notifications/read-all', requireNotificationsEnabled, async (request, response) => {
  await Notification.updateMany({ user: request.auth!.userId }, { $set: { read: true } })
  response.json({ success: true, data: null, message: 'Notifications marked as read.' })
})
router.patch('/notifications/:id/read', requireNotificationsEnabled, async (request, response) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: request.params.id, user: request.auth!.userId },
    { $set: { read: true } },
    { new: true },
  )
  if (!notification) {
    response.status(404).json({ success: false, data: null, message: 'Notification not found.' })
    return
  }
  response.json({ success: true, data: notification, message: 'Notification marked as read.' })
})

export default router
