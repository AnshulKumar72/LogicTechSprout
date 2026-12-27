import mongoose from 'mongoose'
import { model, Schema, type Model, type Types } from 'mongoose'

export interface InternshipEvaluationCriteria {
  quality: number
  timeliness: number
  communication: number
  initiative: number
}

export interface InternshipEvaluationShape {
  internship: Types.ObjectId
  user: Types.ObjectId
  evaluatedBy: Types.ObjectId
  criteria: InternshipEvaluationCriteria
  score: number
  feedback: string
  rank?: 1 | 2 | 3
  evaluatedAt: Date
}

const criteriaSchema = new Schema<InternshipEvaluationCriteria>(
  {
    quality: { type: Number, min: 1, max: 10, required: true },
    timeliness: { type: Number, min: 1, max: 10, required: true },
    communication: { type: Number, min: 1, max: 10, required: true },
    initiative: { type: Number, min: 1, max: 10, required: true },
  },
  { _id: false },
)

const internshipEvaluationSchema = new Schema<InternshipEvaluationShape>(
  {
    internship: { type: Schema.Types.ObjectId, ref: 'Internship', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    evaluatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    criteria: { type: criteriaSchema, required: true },
    score: { type: Number, min: 10, max: 100, required: true },
    feedback: { type: String, trim: true, maxlength: 4000, default: '' },
    rank: { type: Number, enum: [1, 2, 3] },
    evaluatedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true },
)

internshipEvaluationSchema.index({ internship: 1, user: 1 }, { unique: true })
internshipEvaluationSchema.index(
  { internship: 1, rank: 1 },
  { unique: true, partialFilterExpression: { rank: { $type: 'number' } } },
)
internshipEvaluationSchema.index({ internship: 1, score: -1 })

export const InternshipEvaluation =
  (mongoose.models.InternshipEvaluation as Model<InternshipEvaluationShape> | undefined) ??
  model<InternshipEvaluationShape>('InternshipEvaluation', internshipEvaluationSchema)
