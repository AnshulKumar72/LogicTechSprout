import mongoose from 'mongoose'
import { model, Schema, type Model, type Types } from 'mongoose'

export interface AssessmentQuestion {
  text: string
  options: string[]
  correctIndex: number
  explanation: string
}

const questionSchema = new Schema<AssessmentQuestion>(
  {
    text: { type: String, required: true },
    options: {
      type: [String],
      required: true,
      validate: (options: string[]) => options.length === 4,
    },
    correctIndex: { type: Number, min: 0, max: 3, required: true },
    explanation: { type: String, default: '' },
  },
  { _id: true },
)

export interface TestShape {
  name: string
  questions: AssessmentQuestion[]
  duration: number
  scheduledAt: Date
  passingScore: number
  status: 'Upcoming' | 'Live' | 'Completed'
  assignedUsers: Types.ObjectId[]
  maxAttempts: number
}

const testSchema = new Schema<TestShape>(
  {
    name: { type: String, required: true, trim: true },
    questions: { type: [questionSchema], default: [] },
    duration: { type: Number, min: 1, required: true },
    scheduledAt: { type: Date, required: true },
    passingScore: { type: Number, min: 0, max: 100, default: 60 },
    status: { type: String, enum: ['Upcoming', 'Live', 'Completed'], default: 'Upcoming' },
    assignedUsers: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    maxAttempts: { type: Number, min: 0, default: 0 },
  },
  { timestamps: true },
)

export const AssessmentTest =
  (mongoose.models.AssessmentTest as Model<TestShape>) ??
  model<TestShape>('AssessmentTest', testSchema)

export interface QuizShape {
  name: string
  course?: Types.ObjectId
  createdBy?: Types.ObjectId
  questions: AssessmentQuestion[]
  status: 'Draft' | 'Published'
  timeLimit: number
  maxAttempts: number
}

const quizSchema = new Schema<QuizShape>(
  {
    name: { type: String, required: true, trim: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    questions: { type: [questionSchema], default: [] },
    status: { type: String, enum: ['Draft', 'Published'], default: 'Draft' },
    timeLimit: { type: Number, min: 1, default: 30 },
    maxAttempts: { type: Number, min: 0, default: 0 },
  },
  { timestamps: true },
)

quizSchema.index({ createdBy: 1, updatedAt: -1 })

export const Quiz =
  (mongoose.models.Quiz as Model<QuizShape>) ?? model<QuizShape>('Quiz', quizSchema)

export interface AttemptShape {
  user: Types.ObjectId
  targetType: 'AssessmentTest' | 'Quiz'
  targetId: Types.ObjectId
  answers: number[]
  score: number
  percentage: number
  correct: number
  incorrect: number
  total: number
  startedAt: Date
  submittedAt?: Date
}

const attemptSchema = new Schema<AttemptShape>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    targetType: { type: String, enum: ['AssessmentTest', 'Quiz'], required: true },
    targetId: { type: Schema.Types.ObjectId, required: true },
    answers: { type: [Number], default: [] },
    score: { type: Number, min: 0, default: 0 },
    percentage: { type: Number, min: 0, max: 100, default: 0 },
    correct: { type: Number, min: 0, default: 0 },
    incorrect: { type: Number, min: 0, default: 0 },
    total: { type: Number, min: 0, default: 0 },
    startedAt: { type: Date, default: Date.now },
    submittedAt: Date,
  },
  { timestamps: true },
)

attemptSchema.index({ user: 1, targetType: 1, targetId: 1 })

export const Attempt =
  (mongoose.models.Attempt as Model<AttemptShape>) ?? model<AttemptShape>('Attempt', attemptSchema)
