import mongoose from 'mongoose'
import { model, Schema, type Model, type Types } from 'mongoose'

interface Lesson {
  title: string
  videoUrl: string
  duration: string
}

interface CourseModule {
  title: string
  lessons: Lesson[]
}

export interface CourseShape {
  title: string
  instructor: Types.ObjectId
  description: string
  category: string
  level: 'Beginner' | 'Intermediate' | 'Expert'
  price: number
  rating: number
  studentsCount: number
  thumbnail?: string
  modules: CourseModule[]
  status: 'Active' | 'Draft' | 'Pending'
}

const lessonSchema = new Schema<Lesson>(
  {
    title: { type: String, required: true },
    videoUrl: { type: String, default: '' },
    duration: { type: String, default: '0 min' },
  },
  { _id: false },
)

const moduleSchema = new Schema<CourseModule>(
  {
    title: { type: String, required: true },
    lessons: { type: [lessonSchema], default: [] },
  },
  { _id: false },
)

const courseSchema = new Schema<CourseShape>(
  {
    title: { type: String, required: true, trim: true },
    instructor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    description: { type: String, required: true },
    category: { type: String, required: true, index: true },
    level: { type: String, enum: ['Beginner', 'Intermediate', 'Expert'], default: 'Beginner' },
    price: { type: Number, min: 0, default: 0 },
    rating: { type: Number, min: 0, max: 5, default: 0 },
    studentsCount: { type: Number, min: 0, default: 0 },
    thumbnail: String,
    modules: { type: [moduleSchema], default: [] },
    status: { type: String, enum: ['Active', 'Draft', 'Pending'], default: 'Draft' },
  },
  { timestamps: true },
)

courseSchema.index({ status: 1, category: 1, price: 1 })
courseSchema.index({ title: 'text', description: 'text' })

export const Course =
  (mongoose.models.Course as Model<CourseShape>) ?? model<CourseShape>('Course', courseSchema)

export interface EnrollmentShape {
  user: Types.ObjectId
  course: Types.ObjectId
  progress: number
  completedLessons: string[]
  enrolledAt: Date
  completedAt?: Date
}

const enrollmentSchema = new Schema<EnrollmentShape>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    completedLessons: { type: [String], default: [] },
    enrolledAt: { type: Date, default: Date.now },
    completedAt: Date,
  },
  { timestamps: true },
)

enrollmentSchema.index({ user: 1, course: 1 }, { unique: true })

export const Enrollment =
  (mongoose.models.Enrollment as Model<EnrollmentShape>) ??
  model<EnrollmentShape>('Enrollment', enrollmentSchema)
