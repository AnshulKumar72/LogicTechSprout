import mongoose from 'mongoose'
import { model, Schema, type Model, type Types } from 'mongoose'

export interface InternshipTaskAttachment {
  fileName: string
  originalName: string
  size: number
}

export interface InternshipTaskShape {
  internship: Types.ObjectId
  title: string
  description: string
  instructions?: string
  dueAt: Date
  status: 'Published' | 'Closed'
  assignedUsers: Types.ObjectId[]
  createdBy: Types.ObjectId
  attachment?: InternshipTaskAttachment
}

const internshipTaskAttachmentSchema = new Schema<InternshipTaskAttachment>(
  {
    fileName: { type: String, required: true },
    originalName: { type: String, required: true, maxlength: 180 },
    size: { type: Number, min: 1, max: 10 * 1024 * 1024, required: true },
  },
  { _id: false },
)

const internshipTaskSchema = new Schema<InternshipTaskShape>(
  {
    internship: { type: Schema.Types.ObjectId, ref: 'Internship', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    instructions: { type: String, trim: true, maxlength: 4000 },
    dueAt: { type: Date, required: true, index: true },
    status: { type: String, enum: ['Published', 'Closed'], default: 'Published', index: true },
    assignedUsers: [{ type: Schema.Types.ObjectId, ref: 'User', required: true }],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    attachment: { type: internshipTaskAttachmentSchema, default: undefined },
  },
  { timestamps: true },
)

internshipTaskSchema.index({ assignedUsers: 1, dueAt: 1 })
internshipTaskSchema.index({ internship: 1, createdAt: -1 })

export const InternshipTask =
  (mongoose.models.InternshipTask as Model<InternshipTaskShape> | undefined) ??
  model<InternshipTaskShape>('InternshipTask', internshipTaskSchema)
