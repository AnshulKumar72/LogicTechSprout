import mongoose from 'mongoose'
import { model, Schema, type Model, type Types } from 'mongoose'

export interface CertificateShape {
  user: Types.ObjectId
  type: 'Course' | 'Internship' | 'Event' | 'Quiz'
  referenceId: Types.ObjectId
  certificateId: string
  issuedAt: Date
  pdfUrl?: string
  template: string
  revokedAt?: Date
  status?: 'PendingApproval' | 'Approved' | 'Rejected'
  approvalRequestedBy?: Types.ObjectId
  approvedBy?: Types.ObjectId
  approvedAt?: Date
  approvalFeedback?: string
}

const certificateSchema = new Schema<CertificateShape>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['Course', 'Internship', 'Event', 'Quiz'], required: true },
    referenceId: { type: Schema.Types.ObjectId, required: true },
    certificateId: { type: String, required: true, unique: true, index: true },
    issuedAt: { type: Date, default: Date.now },
    pdfUrl: String,
    template: { type: String, default: 'default' },
    revokedAt: Date,
    status: {
      type: String,
      enum: ['PendingApproval', 'Approved', 'Rejected'],
      default: 'Approved',
      index: true,
    },
    approvalRequestedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: Date,
    approvalFeedback: { type: String, trim: true, maxlength: 1000 },
  },
  { timestamps: true },
)

certificateSchema.index({ user: 1, issuedAt: -1 })
certificateSchema.index(
  { user: 1, type: 1, referenceId: 1 },
  { unique: true, partialFilterExpression: { type: 'Internship' } },
)

export const Certificate =
  (mongoose.models.Certificate as Model<CertificateShape>) ??
  model<CertificateShape>('Certificate', certificateSchema)
