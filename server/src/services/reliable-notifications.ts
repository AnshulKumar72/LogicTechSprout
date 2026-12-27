import path from 'node:path'
import {
  Notification,
  NotificationDelivery,
  SystemSetting,
  User,
} from '../models/index.js'
import { sendPlatformNotificationEmail } from './mailer.js'
import { uploadDirectory } from '../config/upload-directory.js'

const maxAttempts = 5
const inProgressWindowMs = 5 * 60 * 1000

export function resolveEmailAttachments(
  attachments: { filename: string; relativePath: string }[] = [],
) {
  return attachments.map(({ filename, relativePath }) => {
    const filePath = path.resolve(uploadDirectory, relativePath)
    if (!filePath.startsWith(`${uploadDirectory}${path.sep}`)) {
      throw new Error('Email attachment path is outside the uploads directory.')
    }
    return { filename, path: filePath }
  })
}

async function attemptEmailDelivery(
  delivery: InstanceType<typeof NotificationDelivery>,
  email: string,
  subject: string,
  body: string,
) {
  if (delivery.attemptCount >= maxAttempts) {
    return { sent: false, error: 'The maximum number of email delivery attempts was reached.' }
  }
  delivery.status = 'Pending'
  delivery.deliveryError = undefined
  delivery.attemptCount += 1
  delivery.lastAttemptAt = new Date()
  await delivery.save()
  return sendClaimedEmail(
    delivery,
    email,
    subject,
    body,
    delivery.emailAttachments,
  )
}

async function sendClaimedEmail(
  delivery: InstanceType<typeof NotificationDelivery>,
  email: string,
  subject: string,
  body: string,
  emailAttachments: { filename: string; relativePath: string }[] = [],
) {
  try {
    const sent = await sendPlatformNotificationEmail(
      email,
      subject,
      body,
      resolveEmailAttachments(emailAttachments),
    )
    if (!sent) {
      delivery.status = 'Failed'
      delivery.deliveryError = 'SMTP is not configured or notifications are disabled.'
      await delivery.save()
      return { sent: false, error: delivery.deliveryError }
    }
    delivery.status = 'Sent'
    delivery.sentAt = new Date()
    delivery.deliveryError = undefined
    await delivery.save()
    return { sent: true }
  } catch (error) {
    delivery.status = 'Failed'
    delivery.deliveryError =
      error instanceof Error ? error.message.slice(0, 1000) : 'Email delivery failed.'
    await delivery.save()
    console.error(`Notification email delivery failed for ${delivery.id}:`, error)
    return { sent: false, error: delivery.deliveryError }
  }
}

export async function createReliableNotification(
  userId: string,
  title: string,
  body: string,
  emailSubject: string,
  emailAttachments: { filename: string; relativePath: string }[] = [],
) {
  const setting = await SystemSetting.findOne({ key: 'notifications' }).lean()
  if (setting?.value === false) {
    return { notification: null, emailSent: false, emailError: 'Notifications are disabled.' }
  }
  const [user, notification] = await Promise.all([
    User.findById(userId).select('email').lean(),
    Notification.create({ user: userId, title, body }),
  ])
  const delivery = await NotificationDelivery.create({
    notification: notification._id,
    user: userId,
    emailSubject,
    emailAttachments,
    status: 'Pending',
  })
  if (!user?.email) {
    delivery.status = 'Failed'
    delivery.deliveryError = 'The notification recipient has no email address.'
    await delivery.save()
    return { notification, delivery, emailSent: false, emailError: delivery.deliveryError }
  }
  const result = await attemptEmailDelivery(delivery, user.email, emailSubject, body)
  return {
    notification,
    delivery,
    emailSent: result.sent,
    ...(!result.sent && result.error ? { emailError: result.error } : {}),
  }
}

export async function retryNotificationDelivery(deliveryId: string) {
  const now = new Date()
  const delivery = await NotificationDelivery.findOneAndUpdate(
    {
      _id: deliveryId,
      attemptCount: { $lt: maxAttempts },
      $or: [
        { status: 'Failed' },
        {
          status: 'Pending',
          $or: [
            { lastAttemptAt: { $lte: new Date(now.getTime() - inProgressWindowMs) } },
            {
              lastAttemptAt: { $exists: false },
              updatedAt: { $lte: new Date(now.getTime() - inProgressWindowMs) },
            },
          ],
        },
      ],
    },
    {
      $set: { status: 'Pending', lastAttemptAt: now },
      $unset: { deliveryError: 1 },
      $inc: { attemptCount: 1 },
    },
    { new: true },
  )
  if (!delivery) {
    const current = await NotificationDelivery.findById(deliveryId)
    if (!current) throw new Error('Notification delivery record not found.')
    if (current.attemptCount >= maxAttempts) {
      throw new Error('This email has reached the maximum number of delivery attempts.')
    }
    throw new Error('Only failed or stale pending email deliveries can be retried.')
  }
  const [notification, user] = await Promise.all([
    Notification.findById(delivery.notification).select('title body').lean(),
    User.findById(delivery.user).select('email').lean(),
  ])
  if (!notification || !user?.email) {
    delivery.status = 'Failed'
    delivery.deliveryError = 'The saved notification or recipient email is no longer available.'
    await delivery.save()
    throw new Error('The saved notification or recipient email is no longer available.')
  }
  const result = await sendClaimedEmail(
    delivery,
    user.email,
    delivery.emailSubject,
    notification.body,
    delivery.emailAttachments,
  )
  return { delivery, emailSent: result.sent, emailError: result.error }
}
