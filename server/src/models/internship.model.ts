import mongoose from 'mongoose'
import { model, Schema, type Model, type Types } from 'mongoose'

export interface InternshipShape {
  title: string
  company: string
  description: string
  skills: string[]
  eligibility?: string[]
  responsibilities?: string[]
  duration: string
  startDate?: Date
  endDate?: Date
  mode: 'Remote' | 'Hybrid' | 'On-site'
  compensationType?: 'Paid' | 'Unpaid'
  stipend: string
  category: string
  openings: number
  deadline: Date
  status: 'Active' | 'Closed' | 'Draft' | 'Archived'
  createdBy: Types.ObjectId
}

const internshipSchema = new Schema<InternshipShape>(
  {
    title: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    skills: { type: [String], default: [] },
    eligibility: { type: [String], default: [] },
    responsibilities: { type: [String], default: [] },
    duration: { type: String, required: true },
    startDate: Date,
    endDate: Date,
    mode: { type: String, enum: ['Remote', 'Hybrid', 'On-site'], required: true },
    compensationType: { type: String, enum: ['Paid', 'Unpaid'], default: 'Unpaid' },
    stipend: { type: String, default: 'Unpaid' },
    category: { type: String, required: true, index: true },
    openings: { type: Number, min: 1, default: 1 },
    deadline: { type: Date, required: true },
    status: { type: String, enum: ['Active', 'Closed', 'Draft', 'Archived'], default: 'Active' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
)

internshipSchema.index({ status: 1, category: 1, deadline: 1 })
internshipSchema.index({ title: 'text', company: 'text', description: 'text' })

export const Internship =
  (mongoose.models.Internship as Model<InternshipShape>) ??
  model<InternshipShape>('Internship', internshipSchema)
