import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { Router, type RequestHandler } from 'express'
import multer from 'multer'
import { isValidObjectId, Types } from 'mongoose'
import { z } from 'zod'
import { requireNavigation } from '../config/navigation.js'
import { internshipSubmissionDirectory } from '../config/private-file-directory.js'
import { authenticate, authorizeRoles, requirePermission } from '../middleware/auth.js'
import {
  InternshipSubmission,
  InternshipTask,
} from '../models/index.js'
import { createReliableNotification } from '../services/reliable-notifications.js'

const router = Router()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 1 },
})
const parseSubmissionAttachment: RequestHandler = (request, response, next) => {
  upload.single('attachment')(request, response, (error) => {
    if (error instanceof multer.MulterError) {
      response.status(400).json({
        success: false,
        data: null,
        message: 'Submit one PDF or ZIP file smaller than 15 MB.',
      })
      return
    }
    if (error) {
      next(error)
      return
    }
    next()
  })
}

const submissionSchema = z
  .object({
    submissionText: z.string().trim().min(1).max(4000),
    projectUrl: z
      .string()
      .trim()
      .max(2048)
      .optional()
      .default('')
      .refine((value) => {
        if (!value) return true
        try {
          return ['http:', 'https:'].includes(new URL(value).protocol)
        } catch {
          return false
        }
      }, 'Enter a valid HTTP or HTTPS project URL.'),
  })
  .strict()

const reviewSchema = z
  .object({
    status: z.enum(['Under Review', 'Accepted', 'Needs Changes', 'Rejected']),
    feedback: z.string().trim().max(4000).optional().default(''),
  })
  .strict()
  .refine(
    ({ status, feedback }) =>
      !['Needs Changes', 'Rejected'].includes(status) || feedback.length >= 3,
    'Add review feedback when requesting changes or rejecting a submission.',
  )

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  internshipId: z.string().refine(isValidObjectId).optional(),
  status: z.enum(['Submitted', 'Under Review', 'Accepted', 'Needs Changes', 'Rejected']).optional(),
})

router.post(
  '/student/internship-tasks/:id/submission',
  authenticate,
  authorizeRoles('Student'),
  requireNavigation('studentTasks'),
  parseSubmissionAttachment,
  async (request, response, next) => {
    let newFilePath: string | undefined
    try {
      const taskId = request.params.id
      if (typeof taskId !== 'string' || !isValidObjectId(taskId)) {
        response.status(404).json({ success: false, data: null, message: 'Task not found.' })
        return
      }
      const body = submissionSchema.parse(request.body)
      const task = await InternshipTask.findOne({
        _id: taskId,
        assignedUsers: request.auth!.userId,
      })
      if (!task) {
        response.status(404).json({ success: false, data: null, message: 'Task not found.' })
        return
      }
      if (task.status !== 'Published') {
        response.status(409).json({ success: false, data: null, message: 'This task is closed.' })
        return
      }
      if (Date.now() > task.dueAt.getTime()) {
        response.status(409).json({ success: false, data: null, message: 'The task deadline has passed.' })
        return
      }

      let attachment:
        | {
            fileName: string
            originalName: string
            contentType: 'application/pdf' | 'application/zip'
            size: number
          }
        | undefined
      if (request.file) {
        const header = request.file.buffer
        const isPdf = header.subarray(0, 5).toString('ascii') === '%PDF-'
        const isZip =
          header.subarray(0, 4).toString('ascii') === 'PK\u0003\u0004' ||
          header.subarray(0, 4).toString('ascii') === 'PK\u0005\u0006'
        const extensionName = path.extname(path.basename(request.file.originalname)).toLowerCase()
        const validPdf = isPdf && extensionName === '.pdf'
        const validZip =
          isZip &&
          extensionName === '.zip' &&
          ['application/zip', 'application/x-zip-compressed'].includes(request.file.mimetype)
        if (!validPdf && !validZip) {
          response.status(400).json({
            success: false,
            data: null,
            message: 'Submission attachments must be valid, correctly named PDF or ZIP files.',
          })
          return
        }
        const extension = validPdf ? '.pdf' : '.zip'
        const contentType = validPdf ? 'application/pdf' : 'application/zip'
        const fileName = `${randomUUID()}${extension}`
        newFilePath = path.join(internshipSubmissionDirectory, fileName)
        await fs.writeFile(newFilePath, request.file.buffer, { flag: 'wx' })
        attachment = {
          fileName,
          originalName: path.basename(request.file.originalname).replace(/[\r\n"]/g, '_').slice(0, 180),
          contentType,
          size: request.file.size,
        }
      }

      const existing = await InternshipSubmission.findOne({
        task: task._id,
        user: request.auth!.userId,
      })
      if (existing && existing.status !== 'Needs Changes') {
        if (newFilePath) await fs.rm(newFilePath, { force: true })
        response.status(409).json({
          success: false,
          data: null,
          message: 'A submitted project can be revised after the reviewer requests changes.',
        })
        return
      }

      const previousFileName = existing?.attachment?.fileName
      const submission =
        existing ??
        new InternshipSubmission({
          task: task._id,
          internship: task.internship,
          user: request.auth!.userId,
        })
      submission.submissionText = body.submissionText
      submission.projectUrl = body.projectUrl || undefined
      submission.status = 'Submitted'
      submission.reviewFeedback = undefined
      submission.reviewedBy = undefined
      submission.reviewedAt = undefined
      submission.submittedAt = new Date()
      if (attachment) submission.attachment = attachment

      try {
        await submission.save()
      } catch (error) {
        if (newFilePath) await fs.rm(newFilePath, { force: true })
        throw error
      }

      let message = 'Project submitted successfully.'
      if (attachment && previousFileName) {
        try {
          await fs.rm(path.join(internshipSubmissionDirectory, previousFileName), { force: true })
        } catch (error) {
          console.error(`Old submission attachment cleanup failed for ${submission.id}:`, error)
          message += ' The previous attachment could not be removed.'
        }
      }
      response.status(existing ? 200 : 201).json({
        success: true,
        data: {
          id: submission.id,
          status: submission.status,
          submittedAt: submission.submittedAt,
          projectUrl: submission.projectUrl,
          submissionText: submission.submissionText,
          attachment: submission.attachment
            ? {
                originalName: submission.attachment.originalName,
                contentType: submission.attachment.contentType,
                size: submission.attachment.size,
              }
            : undefined,
        },
        message,
      })
    } catch (error) {
      if (newFilePath) await fs.rm(newFilePath, { force: true })
      next(error)
    }
  },
)

router.get(
  '/admin/internship-submissions',
  authenticate,
  authorizeRoles('Admin', 'SuperAdmin'),
  requireNavigation('adminInternshipSubmissions'),
  requirePermission('applications', 'read'),
  async (request, response, next) => {
    try {
      const query = listQuerySchema.parse(request.query)
      const filter = {
        ...(query.internshipId ? { internship: query.internshipId } : {}),
        ...(query.status ? { status: query.status } : {}),
      }
      const [submissions, total] = await Promise.all([
        InternshipSubmission.find(filter)
          .select('-attachment.fileName')
          .populate({ path: 'user', select: 'name email' })
          .populate({ path: 'task', select: 'title dueAt' })
          .populate({ path: 'internship', select: 'title company' })
          .sort({ submittedAt: -1 })
          .skip((query.page - 1) * query.limit)
          .limit(query.limit)
          .lean(),
        InternshipSubmission.countDocuments(filter),
      ])
      response.json({
        success: true,
        data: submissions,
        meta: {
          page: query.page,
          limit: query.limit,
          total,
          pages: Math.ceil(total / query.limit),
        },
        message: 'Project submissions loaded.',
      })
    } catch (error) {
      next(error)
    }
  },
)

router.patch(
  '/admin/internship-submissions/:id',
  authenticate,
  authorizeRoles('Admin', 'SuperAdmin'),
  requireNavigation('adminInternshipSubmissions'),
  requirePermission('applications', 'update'),
  async (request, response, next) => {
    try {
      const submissionId = request.params.id
      if (typeof submissionId !== 'string' || !isValidObjectId(submissionId)) {
        response.status(404).json({
          success: false,
          data: null,
          message: 'Project submission not found.',
        })
        return
      }
      const { status, feedback } = reviewSchema.parse(request.body)
      const submission = await InternshipSubmission.findById(submissionId)
      if (!submission) {
        response.status(404).json({
          success: false,
          data: null,
          message: 'Project submission not found.',
        })
        return
      }
      submission.status = status
      submission.reviewFeedback = feedback || undefined
      submission.reviewedBy = new Types.ObjectId(request.auth!.userId)
      submission.reviewedAt = new Date()
      await submission.save()
      let message = `Project submission marked ${status}.`
      const delivery = await createReliableNotification(
        String(submission.user),
        'Internship project reviewed',
        feedback
          ? `Your project was marked ${status}. Feedback: ${feedback}`
          : `Your project was marked ${status}.`,
        `Internship project review: ${status}`,
      )
      if (delivery.emailError && delivery.emailError !== 'Notifications are disabled.') {
        message += ` Review saved; notification email needs retry: ${delivery.emailError}`
      }
      response.json({
        success: true,
        data: submission,
        message,
      })
    } catch (error) {
      next(error)
    }
  },
)

router.get(
  '/internship-submissions/:id/attachment',
  authenticate,
  authorizeRoles('Student', 'Admin', 'SuperAdmin'),
  (request, response, next) => {
    if (request.auth?.role === 'Student') {
      requireNavigation('studentTasks')(request, response, next)
      return
    }
    requirePermission('applications', 'read')(request, response, next)
  },
  async (request, response, next) => {
    try {
      const submissionId = request.params.id
      if (typeof submissionId !== 'string' || !isValidObjectId(submissionId)) {
        response.status(404).json({
          success: false,
          data: null,
          message: 'Submission attachment not found.',
        })
        return
      }
      const submission = await InternshipSubmission.findById(submissionId).select(
        'user attachment',
      )
      if (
        !submission?.attachment ||
        (request.auth!.role === 'Student' && String(submission.user) !== request.auth!.userId)
      ) {
        response.status(404).json({
          success: false,
          data: null,
          message: 'Submission attachment not found.',
        })
        return
      }
      const filePath = path.join(internshipSubmissionDirectory, submission.attachment.fileName)
      try {
        await fs.access(filePath)
      } catch (error) {
        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 'ENOENT'
        ) {
          response.status(404).json({
            success: false,
            data: null,
            message: 'Submission attachment not found.',
          })
          return
        }
        next(error)
        return
      }
      response.setHeader('Cache-Control', 'private, no-store')
      response.setHeader('X-Content-Type-Options', 'nosniff')
      response.download(filePath, submission.attachment.originalName, (error) => {
        if (error) next(error)
      })
    } catch (error) {
      next(error)
    }
  },
)

export default router
