import mongoose from 'mongoose'
import { model, Schema, type Model, type Types } from 'mongoose'

export interface OfferLetterShape {
  application: Types.ObjectId
  internship: Types.ObjectId
  user: Types.ObjectId
  generatedBy: Types.ObjectId
  offerLetterId: string
  fileName: string
  deliveryStatus: 'Pending' | 'Sent' | 'Failed'
  deliveryError?: string
  attemptCount: number
  sentAt?: Date
  revokedAt?: Date
}

const offerLetterSchema = new Schema<OfferLetterShape>(
  {
    application: {
      type: Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      unique: true,
    },
    internship: { type: Schema.Types.ObjectId, ref: 'Internship', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    generatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    offerLetterId: { type: String, required: true, unique: true, index: true },
    fileName: { type: String, required: true, unique: true },
    deliveryStatus: {
      type: String,
      enum: ['Pending', 'Sent', 'Failed'],
      default: 'Pending',
      index: true,
    },
    deliveryError: { type: String, maxlength: 1000 },
    attemptCount: { type: Number, min: 0, default: 0 },
    sentAt: Date,
    revokedAt: Date,
  },
  { timestamps: true },
)

offerLetterSchema.index({ user: 1, createdAt: -1 })

export const OfferLetter =
  (mongoose.models.OfferLetter as Model<OfferLetterShape>) ??
  model<OfferLetterShape>('OfferLetter', offerLetterSchema)
