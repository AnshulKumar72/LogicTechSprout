import mongoose from 'mongoose'
import { model, Schema, type Model, type Types } from 'mongoose'

export interface JobShape {
  title: string
  company: string
  logo?: string
  location: string
  mode: 'Remote' | 'Hybrid' | 'On-site'
  type: 'Full Time' | 'Part Time'
  salary: string
  department: string
  description: string
  requirements: string[]
  status: 'Active' | 'Closed'
  postedAt: Date
  createdBy?: Types.ObjectId
}

const jobSchema = new Schema<JobShape>(
  {
    title: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    logo: String,
    location: { type: String, required: true },
    mode: { type: String, enum: ['Remote', 'Hybrid', 'On-site'], required: true },
    type: { type: String, enum: ['Full Time', 'Part Time'], required: true },
    salary: { type: String, required: true },
    department: { type: String, required: true },
    description: { type: String, required: true },
    requirements: { type: [String], default: [] },
    status: { type: String, enum: ['Active', 'Closed'], default: 'Active' },
    postedAt: { type: Date, default: Date.now },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

jobSchema.index({ status: 1, mode: 1, type: 1 })
jobSchema.index({ createdBy: 1, postedAt: -1 })
jobSchema.index({ title: 'text', company: 'text', department: 'text', description: 'text' })

export const Job = (mongoose.models.Job as Model<JobShape>) ?? model<JobShape>('Job', jobSchema)
