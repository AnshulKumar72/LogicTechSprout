import mongoose from 'mongoose'
import { model, Schema, type Model, type Types } from 'mongoose'

export interface InternshipSubmissionAttachment {
  fileName: string
  originalName: string
  contentType: 'application/pdf' | 'application/zip'
  size: number
}

export interface InternshipSubmissionShape {
  task: Types.ObjectId
  internship: Types.ObjectId
  user: Types.ObjectId
  submissionText: string
  projectUrl?: string
  attachment?: InternshipSubmissionAttachment
  status: 'Submitted' | 'Under Review' | 'Accepted' | 'Needs Changes' | 'Rejected'
  reviewFeedback?: string
  reviewedBy?: Types.ObjectId
  reviewedAt?: Date
  submittedAt: Date
}

const internshipSubmissionAttachmentSchema = new Schema<InternshipSubmissionAttachment>(
  {
    fileName: { type: String, required: true },
    originalName: { type: String, required: true, maxlength: 180 },
    contentType: { type: String, enum: ['application/pdf', 'application/zip'], required: true },
    size: { type: Number, min: 1, max: 15 * 1024 * 1024, required: true },
  },
  { _id: false },
)

const internshipSubmissionSchema = new Schema<InternshipSubmissionShape>(
  {
    task: { type: Schema.Types.ObjectId, ref: 'InternshipTask', required: true },
    internship: { type: Schema.Types.ObjectId, ref: 'Internship', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    submissionText: { type: String, required: true, trim: true, maxlength: 4000 },
    projectUrl: { type: String, trim: true, maxlength: 2048 },
    attachment: { type: internshipSubmissionAttachmentSchema, default: undefined },
    status: {
      type: String,
      enum: ['Submitted', 'Under Review', 'Accepted', 'Needs Changes', 'Rejected'],
      default: 'Submitted',
      index: true,
    },
    reviewFeedback: { type: String, trim: true, maxlength: 4000 },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    submittedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true },
)

internshipSubmissionSchema.index({ user: 1, task: 1 }, { unique: true })
internshipSubmissionSchema.index({ internship: 1, status: 1, submittedAt: -1 })

export const InternshipSubmission =
  (mongoose.models.InternshipSubmission as Model<InternshipSubmissionShape> | undefined) ??
  model<InternshipSubmissionShape>('InternshipSubmission', internshipSubmissionSchema)
