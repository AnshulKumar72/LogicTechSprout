import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { Router, type RequestHandler } from 'express'
import multer from 'multer'
import { isValidObjectId } from 'mongoose'
import { z } from 'zod'
import { internshipTaskDirectory } from '../config/private-file-directory.js'
import { requireNavigation } from '../config/navigation.js'
import { authenticate, authorizeRoles, requirePermission } from '../middleware/auth.js'
import {
  Application,
  AuditLog,
  Internship,
  InternshipTask,
} from '../models/index.js'
import { createReliableNotification } from '../services/reliable-notifications.js'

const router = Router()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
})
const parseTaskAttachment: RequestHandler = (request, response, next) => {
  upload.single('attachment')(request, response, (error) => {
    if (error instanceof multer.MulterError) {
      response.status(400).json({
        success: false,
        data: null,
        message: 'Task attachment must be a single PDF smaller than 10 MB.',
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

const createTaskSchema = z.object({
  internshipId: z.string().refine(isValidObjectId, 'Choose a valid internship.'),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(5).max(4000),
  instructions: z.string().trim().max(4000).optional().default(''),
  dueAt: z.string().datetime({ offset: true }),
}).strict()

const updateTaskSchema = z.object({
  status: z.enum(['Published', 'Closed']),
}).strict()

router.get(
  '/admin/internship-tasks',
  authenticate,
  authorizeRoles('Admin', 'SuperAdmin'),
  requireNavigation('adminInternshipTasks'),
  requirePermission('applications', 'read'),
  async (request, response, next) => {
    try {
      const internshipId =
        typeof request.query.internshipId === 'string' ? request.query.internshipId : undefined
      if (internshipId && !isValidObjectId(internshipId)) {
        response.status(400).json({ success: false, data: null, message: 'Invalid internship.' })
        return
      }
      const tasks = await InternshipTask.find(internshipId ? { internship: internshipId } : {})
        .select('title description dueAt status internship attachment createdAt assignedUsers')
        .populate({ path: 'internship', select: 'title company' })
        .sort({ createdAt: -1 })
        .lean()
      response.json({
        success: true,
        data: tasks.map(({ assignedUsers, ...task }) => ({
          ...task,
          attachment: task.attachment
            ? { originalName: task.attachment.originalName, size: task.attachment.size }
            : undefined,
          assignedCount: assignedUsers.length,
        })),
        message: 'Internship tasks loaded.',
      })
    } catch (error) {
      next(error)
    }
  },
)

router.post(
  '/admin/internship-tasks',
  authenticate,
  authorizeRoles('Admin', 'SuperAdmin'),
  requireNavigation('adminInternshipTasks'),
  requirePermission('applications', 'create'),
  parseTaskAttachment,
  async (request, response, next) => {
    let storedFilePath: string | undefined
    try {
      const body = createTaskSchema.parse(request.body)
      const dueAt = new Date(body.dueAt)
      if (dueAt.getTime() <= Date.now()) {
        response.status(400).json({ success: false, data: null, message: 'Choose a future due date.' })
        return
      }
      const internship = await Internship.findById(body.internshipId).select('title').lean()
      if (!internship) {
        response.status(404).json({ success: false, data: null, message: 'Internship not found.' })
        return
      }
      const assignedUsers = await Application.distinct('user', {
        targetType: 'internship',
        target: internship._id,
        status: { $in: ['Selected', 'Hired'] },
      })
      if (!assignedUsers.length) {
        response.status(409).json({
          success: false,
          data: null,
          message: 'Select at least one applicant before assigning an internship task.',
        })
        return
      }

      let attachment:
        | { fileName: string; originalName: string; size: number }
        | undefined
      if (request.file) {
        if (request.file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
          response.status(400).json({
            success: false,
            data: null,
            message: 'Task attachments must be valid PDF files.',
          })
          return
        }
        const fileName = `${randomUUID()}.pdf`
        storedFilePath = path.join(internshipTaskDirectory, fileName)
        await fs.writeFile(storedFilePath, request.file.buffer, { flag: 'wx' })
        attachment = {
          fileName,
          originalName: path.basename(request.file.originalname).replace(/[\r\n"]/g, '_').slice(0, 180),
          size: request.file.size,
        }
      }

      let task
      try {
        task = await InternshipTask.create({
          internship: internship._id,
          title: body.title,
          description: body.description,
          instructions: body.instructions,
          dueAt,
          assignedUsers,
          createdBy: request.auth!.userId,
          ...(attachment ? { attachment } : {}),
        })
      } catch (error) {
        if (storedFilePath) await fs.rm(storedFilePath, { force: true })
        throw error
      }

      try {
        await AuditLog.create({
          actor: request.auth!.userId,
          action: 'INTERNSHIP_TASK_CREATED',
          resource: 'internshipTasks',
          details: { taskId: String(task._id), internshipId: body.internshipId },
        })
      } catch (error) {
        console.error(`Internship task audit record failed for ${task.id}:`, error)
      }
      let message = `Task assigned to ${assignedUsers.length} selected intern(s).`
      const notificationResults = await Promise.allSettled(
        assignedUsers.map((user) =>
          createReliableNotification(
            String(user),
            'New internship task',
            `A new task, ${body.title}, is available for ${internship.title}.`,
            `New internship task: ${body.title}`,
          ),
        ),
      )
      const undeliveredCount = notificationResults.filter(
        (result) =>
          result.status === 'rejected' ||
          Boolean(
            result.value.emailError &&
              result.value.emailError !== 'Notifications are disabled.',
          ),
      ).length
      if (undeliveredCount) {
        message += ` Task saved; ${undeliveredCount} notification email(s) need retry.`
        for (const result of notificationResults) {
          if (result.status === 'rejected') {
            console.error(`Internship task notification failed for ${task.id}:`, result.reason)
          }
        }
      }
      response.status(201).json({
        success: true,
        data: {
          id: task.id,
          internship: task.internship,
          title: task.title,
          description: task.description,
          dueAt: task.dueAt,
          status: task.status,
          attachment: task.attachment
            ? { originalName: task.attachment.originalName, size: task.attachment.size }
            : undefined,
          assignedCount: assignedUsers.length,
        },
        message,
      })
    } catch (error) {
      next(error)
    }
  },
)

router.patch(
  '/admin/internship-tasks/:id',
  authenticate,
  authorizeRoles('Admin', 'SuperAdmin'),
  requireNavigation('adminInternshipTasks'),
  requirePermission('applications', 'update'),
  async (request, response, next) => {
    try {
      const taskId = request.params.id
      if (typeof taskId !== 'string' || !isValidObjectId(taskId)) {
        response.status(404).json({ success: false, data: null, message: 'Task not found.' })
        return
      }
      const { status } = updateTaskSchema.parse(request.body)
      const task = await InternshipTask.findByIdAndUpdate(
        taskId,
        { $set: { status } },
        { new: true, runValidators: true },
      )
      if (!task) {
        response.status(404).json({ success: false, data: null, message: 'Task not found.' })
        return
      }
      response.json({
        success: true,
        data: task,
        message: status === 'Closed' ? 'Internship task closed.' : 'Internship task reopened.',
      })
    } catch (error) {
      next(error)
    }
  },
)

router.get(
  '/internship-tasks/:id/attachment',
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
      const taskId = request.params.id
      if (typeof taskId !== 'string' || !isValidObjectId(taskId)) {
        response.status(404).json({ success: false, data: null, message: 'Task attachment not found.' })
        return
      }
      const task = await InternshipTask.findById(taskId).select('attachment assignedUsers')
      if (
        !task?.attachment ||
        (request.auth!.role === 'Student' &&
          !task.assignedUsers.some((userId) => String(userId) === request.auth!.userId))
      ) {
        response.status(404).json({ success: false, data: null, message: 'Task attachment not found.' })
        return
      }
      const filePath = path.join(internshipTaskDirectory, task.attachment.fileName)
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
            message: 'Task attachment not found.',
          })
          return
        }
        next(error)
        return
      }
      response.setHeader('Cache-Control', 'private, no-store')
      response.setHeader('X-Content-Type-Options', 'nosniff')
      response.download(filePath, task.attachment.originalName, (error) => {
        if (error) next(error)
      })
    } catch (error) {
      next(error)
    }
  },
)

export default router
