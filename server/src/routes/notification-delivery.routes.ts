import { Router } from 'express'
import { isValidObjectId, Types } from 'mongoose'
import { z } from 'zod'
import { requireNavigation } from '../config/navigation.js'
import { authenticate, authorizeRoles, requirePermission } from '../middleware/auth.js'
import { AuditLog, NotificationDelivery } from '../models/index.js'
import { retryNotificationDelivery } from '../services/reliable-notifications.js'

const router = Router()

router.get(
  '/admin/notification-deliveries',
  authenticate,
  authorizeRoles('Admin', 'SuperAdmin'),
  requireNavigation('adminNotificationDeliveries'),
  requirePermission('applications', 'read'),
  async (request, response, next) => {
    try {
      const status = z.enum(['Pending', 'Sent', 'Failed']).safeParse(request.query.status ?? 'Failed')
      if (!status.success) {
        response.status(400).json({
          success: false,
          data: null,
          message: 'Choose a valid email delivery status.',
        })
        return
      }
      const deliveries = await NotificationDelivery.find({ status: status.data })
        .select('-emailAttachments')
        .populate({ path: 'notification', select: 'title body' })
        .populate({ path: 'user', select: 'name email' })
        .sort({ updatedAt: -1 })
        .limit(100)
        .lean()
      response.json({
        success: true,
        data: deliveries,
        message: 'Email delivery records loaded.',
      })
    } catch (error) {
      next(error)
    }
  },
)

router.post(
  '/admin/notification-deliveries/:id/retry',
  authenticate,
  authorizeRoles('Admin', 'SuperAdmin'),
  requireNavigation('adminNotificationDeliveries'),
  requirePermission('applications', 'update'),
  async (request, response, next) => {
    try {
      const deliveryId = request.params.id
      if (typeof deliveryId !== 'string' || !isValidObjectId(deliveryId)) {
        response.status(404).json({
          success: false,
          data: null,
          message: 'Email delivery record not found.',
        })
        return
      }
      const currentDelivery = await NotificationDelivery.findById(deliveryId)
      if (!currentDelivery) {
        response.status(404).json({
          success: false,
          data: null,
          message: 'Email delivery record not found.',
        })
        return
      }
      const stalePending =
        currentDelivery.status === 'Pending' &&
        Date.now() -
          (currentDelivery.lastAttemptAt ?? currentDelivery.updatedAt ?? new Date()).getTime() >=
          5 * 60 * 1000
      if (currentDelivery.status !== 'Failed' && !stalePending) {
        response.status(409).json({
          success: false,
          data: null,
          message: 'Only failed or stale pending email deliveries can be retried.',
        })
        return
      }
      if (currentDelivery.attemptCount >= 5) {
        response.status(409).json({
          success: false,
          data: null,
          message: 'This email has reached the maximum number of delivery attempts.',
        })
        return
      }
      let result: Awaited<ReturnType<typeof retryNotificationDelivery>>
      try {
        result = await retryNotificationDelivery(deliveryId)
      } catch (error) {
        if (
          error instanceof Error &&
          [
            'This email has reached the maximum number of delivery attempts.',
            'Only failed or stale pending email deliveries can be retried.',
          ].includes(error.message)
        ) {
          response.status(409).json({ success: false, data: null, message: error.message })
          return
        }
        throw error
      }
      try {
        await AuditLog.create({
          actor: new Types.ObjectId(request.auth!.userId),
          action: 'NOTIFICATION_EMAIL_RETRIED',
          resource: 'notifications',
          details: {
            deliveryId,
            deliveryStatus: result.delivery.status,
          },
        })
      } catch (error) {
        console.error(`Notification delivery audit record failed for ${deliveryId}:`, error)
      }
      response.status(result.emailSent ? 200 : 503).json({
        success: result.emailSent,
        data: result.delivery,
        message: result.emailSent
          ? 'Notification email sent.'
          : `Email delivery failed: ${result.emailError ?? 'SMTP is unavailable.'}`,
      })
    } catch (error) {
      next(error)
    }
  },
)

export default router
