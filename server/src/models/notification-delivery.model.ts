import mongoose from 'mongoose'
import { model, Schema, type Model, type Types } from 'mongoose'

export interface NotificationDeliveryShape {
  notification: Types.ObjectId
  user: Types.ObjectId
  emailSubject: string
  emailAttachments?: { filename: string; relativePath: string }[]
  status: 'Pending' | 'Sent' | 'Failed'
  attemptCount: number
  deliveryError?: string
  sentAt?: Date
  lastAttemptAt?: Date
  updatedAt?: Date
}

const notificationDeliverySchema = new Schema<NotificationDeliveryShape>(
  {
    notification: {
      type: Schema.Types.ObjectId,
      ref: 'Notification',
      required: true,
      unique: true,
    },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    emailSubject: { type: String, required: true, trim: true, maxlength: 200 },
    emailAttachments: [
      {
        _id: false,
        filename: { type: String, required: true, trim: true, maxlength: 200 },
        relativePath: { type: String, required: true, trim: true, maxlength: 500 },
      },
    ],
    status: { type: String, enum: ['Pending', 'Sent', 'Failed'], default: 'Pending', index: true },
    attemptCount: { type: Number, min: 0, max: 5, default: 0 },
    deliveryError: { type: String, maxlength: 1000 },
    sentAt: Date,
    lastAttemptAt: Date,
  },
  { timestamps: true },
)

notificationDeliverySchema.index({ status: 1, updatedAt: -1 })

export const NotificationDelivery =
  (mongoose.models.NotificationDelivery as Model<NotificationDeliveryShape> | undefined) ??
  model<NotificationDeliveryShape>('NotificationDelivery', notificationDeliverySchema)
