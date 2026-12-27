import mongoose from 'mongoose'
import { model, Schema, type Model, type Types } from 'mongoose'

export interface EventShape {
  title: string
  type: 'Live Workshop' | 'Webinar' | 'Hackathon'
  description: string
  date: Date
  time: string
  mode: 'Online' | 'In-person' | 'Hybrid'
  venue?: string
  link?: string
  capacity: number
  registeredCount: number
  banner?: string
  status: 'Open' | 'Closed' | 'Upcoming' | 'Draft'
  createdBy: Types.ObjectId
}

const eventSchema = new Schema<EventShape>(
  {
    title: { type: String, required: true, trim: true },
    type: { type: String, enum: ['Live Workshop', 'Webinar', 'Hackathon'], required: true },
    description: { type: String, required: true },
    date: { type: Date, required: true },
    time: { type: String, required: true },
    mode: { type: String, enum: ['Online', 'In-person', 'Hybrid'], default: 'Online' },
    venue: String,
    link: String,
    capacity: { type: Number, min: 1, default: 100 },
    registeredCount: { type: Number, min: 0, default: 0 },
    banner: String,
    status: { type: String, enum: ['Open', 'Closed', 'Upcoming', 'Draft'], default: 'Upcoming' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
)

eventSchema.index({ date: 1, status: 1 })
eventSchema.index({ title: 'text', description: 'text' })

export const TechEvent =
  (mongoose.models.TechEvent as Model<EventShape>) ?? model<EventShape>('TechEvent', eventSchema)

export interface EventRegistrationShape {
  user: Types.ObjectId
  event: Types.ObjectId
  status: 'Registered' | 'Attended' | 'Cancelled'
  registeredAt: Date
}

const eventRegistrationSchema = new Schema<EventRegistrationShape>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    event: { type: Schema.Types.ObjectId, ref: 'TechEvent', required: true },
    status: { type: String, enum: ['Registered', 'Attended', 'Cancelled'], default: 'Registered' },
    registeredAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

eventRegistrationSchema.index({ user: 1, event: 1 }, { unique: true })

export const EventRegistration =
  (mongoose.models.EventRegistration as Model<EventRegistrationShape>) ??
  model<EventRegistrationShape>('EventRegistration', eventRegistrationSchema)
