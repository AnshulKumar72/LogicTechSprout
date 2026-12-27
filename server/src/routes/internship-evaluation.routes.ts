import { Router } from 'express'
import { isValidObjectId, Types } from 'mongoose'
import { z } from 'zod'
import { requireNavigation } from '../config/navigation.js'
import { authenticate, authorizeRoles, requirePermission } from '../middleware/auth.js'
import { Application, Internship, InternshipEvaluation } from '../models/index.js'

const router = Router()
const criteriaSchema = z
  .object({
    quality: z.number().int().min(1).max(10),
    timeliness: z.number().int().min(1).max(10),
    communication: z.number().int().min(1).max(10),
    initiative: z.number().int().min(1).max(10),
  })
  .strict()
const evaluationSchema = z
  .object({
    internshipId: z.string().refine(isValidObjectId, 'Choose a valid internship.'),
    criteria: criteriaSchema,
    feedback: z.string().trim().max(4000).optional().default(''),
    rank: z.union([z.literal(1), z.literal(2), z.literal(3), z.null()]).optional(),
  })
  .strict()

router.get(
  '/admin/internship-evaluations',
  authenticate,
  authorizeRoles('Admin', 'SuperAdmin'),
  requireNavigation('adminInternshipEvaluations'),
  requirePermission('applications', 'read'),
  async (request, response, next) => {
    try {
      const internshipId =
        typeof request.query.internshipId === 'string' ? request.query.internshipId : ''
      if (!isValidObjectId(internshipId)) {
        response.status(400).json({
          success: false,
          data: null,
          message: 'Choose a valid internship to view evaluations.',
        })
        return
      }
      const [internship, applications, evaluations] = await Promise.all([
        Internship.findById(internshipId).select('title company').lean(),
        Application.find({
          targetType: 'internship',
          target: internshipId,
          status: { $in: ['Selected', 'Hired'] },
        })
          .select('user status')
          .populate({ path: 'user', select: 'name email' })
          .lean(),
        InternshipEvaluation.find({ internship: internshipId }).lean(),
      ])
      if (!internship) {
        response.status(404).json({ success: false, data: null, message: 'Internship not found.' })
        return
      }
      const evaluationByUser = new Map(
        evaluations.map((evaluation) => [String(evaluation.user), evaluation]),
      )
      response.json({
        success: true,
        data: applications.map((application) => ({
          applicationStatus: application.status,
          user: application.user,
          evaluation: evaluationByUser.get(String(application.user?._id)) ?? null,
        })),
        message: 'Internship evaluations loaded.',
      })
    } catch (error) {
      next(error)
    }
  },
)

router.put(
  '/admin/internship-evaluations/:userId',
  authenticate,
  authorizeRoles('Admin', 'SuperAdmin'),
  requireNavigation('adminInternshipEvaluations'),
  requirePermission('applications', 'update'),
  async (request, response, next) => {
    try {
      const userId = request.params.userId
      if (typeof userId !== 'string' || !isValidObjectId(userId)) {
        response.status(404).json({
          success: false,
          data: null,
          message: 'Eligible intern not found.',
        })
        return
      }
      const body = evaluationSchema.parse(request.body)
      const eligibleApplication = await Application.exists({
        user: userId,
        targetType: 'internship',
        target: body.internshipId,
        status: { $in: ['Selected', 'Hired'] },
      })
      if (!eligibleApplication) {
        response.status(404).json({
          success: false,
          data: null,
          message: 'Only selected interns can be evaluated.',
        })
        return
      }
      const criteria = body.criteria
      const score = Math.round(
        ((criteria.quality +
          criteria.timeliness +
          criteria.communication +
          criteria.initiative) /
          4) *
          10,
      )
      const evaluation =
        (await InternshipEvaluation.findOne({
          internship: body.internshipId,
          user: userId,
        })) ??
        new InternshipEvaluation({
          internship: body.internshipId,
          user: userId,
        })
      evaluation.evaluatedBy = new Types.ObjectId(request.auth!.userId)
      evaluation.criteria = criteria
      evaluation.score = score
      evaluation.feedback = body.feedback
      evaluation.rank = body.rank ?? undefined
      evaluation.evaluatedAt = new Date()
      await evaluation.save()
      response.json({
        success: true,
        data: evaluation,
        message: body.rank
          ? `Evaluation saved and manually ranked #${body.rank}.`
          : 'Evaluation saved.',
      })
    } catch (error) {
      next(error)
    }
  },
)

router.get(
  '/student/internship-evaluations',
  authenticate,
  authorizeRoles('Student'),
  requireNavigation('studentEvaluations'),
  async (request, response, next) => {
    try {
      const evaluations = await InternshipEvaluation.find({ user: request.auth!.userId })
        .select('-evaluatedBy')
        .populate({ path: 'internship', select: 'title company' })
        .sort({ evaluatedAt: -1 })
        .lean()
      response.json({
        success: true,
        data: evaluations,
        message: 'Your internship evaluations loaded.',
      })
    } catch (error) {
      next(error)
    }
  },
)

export default router
