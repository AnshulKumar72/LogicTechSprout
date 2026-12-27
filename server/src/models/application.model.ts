import mongoose from 'mongoose'
import { model, Schema, type Model, type Types } from 'mongoose'

export interface ApplicationApplicantSnapshotShape {
  name: string
  email: string
  phone?: string
  collegeName?: string
  degree?: string
  graduationYear?: string
  skills: string[]
  resumeUrl?: string
  githubUrl?: string
  linkedInUrl?: string
  portfolioUrl?: string
}

export interface ApplicationShape {
  user: Types.ObjectId
  targetType: 'internship' | 'job'
  target: Types.ObjectId
  resumeUrl?: string
  coverLetter?: string
  applicantSnapshot?: ApplicationApplicantSnapshotShape
  whyInterested?: string
  relevantProjects?: string
  status:
    | 'Applied'
    | 'Pending'
    | 'Under Review'
    | 'Shortlisted'
    | 'Selected'
    | 'Interviewed'
    | 'Offer'
    | 'Rejected'
    | 'Hired'
    | 'Withdrawn'
  appliedAt: Date
}

const applicantSnapshotSchema = new Schema<ApplicationApplicantSnapshotShape>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 40 },
    collegeName: { type: String, trim: true, maxlength: 160 },
    degree: { type: String, trim: true, maxlength: 120 },
    graduationYear: { type: String, trim: true, maxlength: 60 },
    skills: { type: [String], default: [] },
    resumeUrl: { type: String, trim: true, maxlength: 2048 },
    githubUrl: { type: String, trim: true, maxlength: 2048 },
    linkedInUrl: { type: String, trim: true, maxlength: 2048 },
    portfolioUrl: { type: String, trim: true, maxlength: 2048 },
  },
  { _id: false },
)

const applicationSchema = new Schema<ApplicationShape>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    targetType: { type: String, enum: ['internship', 'job'], required: true },
    target: { type: Schema.Types.ObjectId, required: true, index: true },
    resumeUrl: String,
    coverLetter: { type: String, maxlength: 5000 },
    applicantSnapshot: { type: applicantSnapshotSchema },
    whyInterested: { type: String, trim: true, maxlength: 4000 },
    relevantProjects: { type: String, trim: true, maxlength: 4000 },
    status: {
      type: String,
      enum: [
        'Applied',
        'Pending',
        'Under Review',
        'Shortlisted',
        'Selected',
        'Interviewed',
        'Offer',
        'Rejected',
        'Hired',
        'Withdrawn',
      ],
      default: 'Applied',
    },
    appliedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

applicationSchema.index({ user: 1, targetType: 1, target: 1 }, { unique: true })
applicationSchema.index({ status: 1, appliedAt: -1 })
applicationSchema.index({ resumeUrl: 1 })

export const Application =
  (mongoose.models.Application as Model<ApplicationShape>) ??
  model<ApplicationShape>('Application', applicationSchema)
