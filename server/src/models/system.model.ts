import mongoose from 'mongoose'
import { model, Schema, type Model, type Types } from 'mongoose'

export interface ContactMessageShape {
  name: string
  email: string
  message: string
  status: 'New' | 'Read' | 'Replied'
}

const contactMessageSchema = new Schema<ContactMessageShape>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true },
    message: { type: String, required: true, maxlength: 5000 },
    status: { type: String, enum: ['New', 'Read', 'Replied'], default: 'New' },
  },
  { timestamps: true },
)

export const ContactMessage =
  (mongoose.models.ContactMessage as Model<ContactMessageShape>) ??
  model<ContactMessageShape>('ContactMessage', contactMessageSchema)

export interface ServiceInquiryShape {
  name: string
  email: string
  service: string
  details: string
  budget?: string
}

const serviceInquirySchema = new Schema<ServiceInquiryShape>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    service: { type: String, required: true },
    details: { type: String, required: true, maxlength: 5000 },
    budget: String,
  },
  { timestamps: true },
)

export const ServiceInquiry =
  (mongoose.models.ServiceInquiry as Model<ServiceInquiryShape>) ??
  model<ServiceInquiryShape>('ServiceInquiry', serviceInquirySchema)

export interface EducatorRequestShape {
  user?: Types.ObjectId
  accountType?: 'Educator' | 'Recruiter'
  name: string
  email: string
  expertise?: string
  experience?: string
  demoUrl?: string
  resumeUrl?: string
  company?: string
  website?: string
  message: string
  status: 'Pending' | 'Approved' | 'Rejected'
}

const educatorRequestSchema = new Schema<EducatorRequestShape>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    accountType: { type: String, enum: ['Educator', 'Recruiter'], default: 'Educator' },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    expertise: String,
    experience: String,
    demoUrl: String,
    resumeUrl: String,
    company: String,
    website: String,
    message: { type: String, required: true, maxlength: 5000 },
    status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
  },
  { timestamps: true },
)

export const EducatorRequest =
  (mongoose.models.EducatorRequest as Model<EducatorRequestShape>) ??
  model<EducatorRequestShape>('EducatorRequest', educatorRequestSchema)

export interface NotificationShape {
  user: Types.ObjectId
  title: string
  body: string
  read: boolean
}

const notificationSchema = new Schema<NotificationShape>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
)

notificationSchema.index({ user: 1, createdAt: -1 })

export const Notification =
  (mongoose.models.Notification as Model<NotificationShape>) ??
  model<NotificationShape>('Notification', notificationSchema)

export interface SystemSettingShape {
  key: string
  value: unknown
}

const systemSettingSchema = new Schema<SystemSettingShape>(
  {
    key: { type: String, required: true, unique: true, trim: true },
    value: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
)

export const SystemSetting =
  (mongoose.models.SystemSetting as Model<SystemSettingShape>) ??
  model<SystemSettingShape>('SystemSetting', systemSettingSchema)

export interface AuditLogShape {
  actor: Types.ObjectId
  action: string
  resource: string
  details?: Record<string, unknown>
  timestamp: Date
}

const auditLogSchema = new Schema<AuditLogShape>(
  {
    actor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true },
    resource: { type: String, required: true },
    details: { type: Schema.Types.Mixed },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false },
)

export const AuditLog =
  (mongoose.models.AuditLog as Model<AuditLogShape>) ??
  model<AuditLogShape>('AuditLog', auditLogSchema)
