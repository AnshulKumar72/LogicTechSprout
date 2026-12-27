import mongoose from 'mongoose'
import { Schema, model, type HydratedDocument, type Model } from 'mongoose'
import type { UserRole } from '../types/auth.js'

export type UserStatus = 'Active' | 'Inactive' | 'Banned'
export type UserGender = 'Female' | 'Male' | 'Non-binary' | 'Prefer not to say'
export type ExperienceLevel = 'Fresher' | 'Experienced'

export interface UserShape {
  name: string
  email: string
  passwordHash?: string
  role: UserRole
  status: UserStatus
  avatar?: string
  phone?: string
  bio?: string
  skills: string[]
  resumeUrl?: string
  emailVerified?: boolean
  googleId?: string
  dateOfBirth?: Date
  gender?: UserGender
  collegeName?: string
  degree?: string
  specialization?: string
  educationYear?: string
  currentSemester?: string
  preferredInternshipDomain?: string
  experienceLevel?: ExperienceLevel
  linkedInUrl?: string
  githubUrl?: string
  portfolioUrl?: string
  currentCity?: string
  state?: string
  profileCompleted?: boolean
  profileCompletionPercentage?: number
  lastLogin?: Date
  refreshTokenHash?: string
  passwordResetTokenHash?: string
  passwordResetExpires?: Date
  emailVerificationTokenHash?: string
  emailVerificationExpires?: Date
  emailVerificationSentAt?: Date
  emailVerificationAttempts?: number
  failedLoginAttempts?: number
  loginLockedUntil?: Date
  createdAt?: Date
  updatedAt?: Date
}

export type UserDocument = HydratedDocument<UserShape>

const userSchema = new Schema<UserShape>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, select: false },
    role: {
      type: String,
      enum: ['SuperAdmin', 'Admin', 'Educator', 'Recruiter', 'Student'],
      default: 'Student',
      required: true,
    },
    status: { type: String, enum: ['Active', 'Inactive', 'Banned'], default: 'Active' },
    avatar: String,
    phone: String,
    bio: { type: String, maxlength: 2000 },
    skills: { type: [String], default: [] },
    resumeUrl: String,
    emailVerified: { type: Boolean, default: true },
    googleId: { type: String, select: false },
    dateOfBirth: Date,
    gender: { type: String, enum: ['Female', 'Male', 'Non-binary', 'Prefer not to say'] },
    collegeName: { type: String, trim: true, maxlength: 160 },
    degree: { type: String, trim: true, maxlength: 120 },
    specialization: { type: String, trim: true, maxlength: 120 },
    educationYear: { type: String, trim: true, maxlength: 60 },
    currentSemester: { type: String, trim: true, maxlength: 40 },
    preferredInternshipDomain: { type: String, trim: true, maxlength: 120 },
    experienceLevel: { type: String, enum: ['Fresher', 'Experienced'] },
    linkedInUrl: { type: String, trim: true, maxlength: 2048 },
    githubUrl: { type: String, trim: true, maxlength: 2048 },
    portfolioUrl: { type: String, trim: true, maxlength: 2048 },
    currentCity: { type: String, trim: true, maxlength: 120 },
    state: { type: String, trim: true, maxlength: 120 },
    profileCompleted: { type: Boolean, default: false },
    profileCompletionPercentage: { type: Number, min: 0, max: 100, default: 0 },
    lastLogin: Date,
    refreshTokenHash: { type: String, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    emailVerificationTokenHash: { type: String, select: false },
    emailVerificationExpires: { type: Date, select: false },
    emailVerificationSentAt: { type: Date, select: false },
    emailVerificationAttempts: { type: Number, min: 0, max: 5, default: 0, select: false },
    failedLoginAttempts: { type: Number, min: 0, default: 0, select: false },
    loginLockedUntil: { type: Date, select: false },
  },
  { timestamps: true },
)

userSchema.index({ role: 1, status: 1 })
userSchema.index({ googleId: 1 }, { unique: true, sparse: true })

export const User =
  (mongoose.models.User as Model<UserShape> | undefined) ?? model<UserShape>('User', userSchema)
