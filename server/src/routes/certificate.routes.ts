import { Router, type Request } from 'express'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import PDFDocument from 'pdfkit'
import { isValidObjectId } from 'mongoose'
import {
  AuditLog,
  Application,
  Certificate,
  InternshipEvaluation,
  Internship,
  User,
} from '../models/index.js'
import { authenticate, authorizeRoles, requirePermission } from '../middleware/auth.js'
import { requireNavigation } from '../config/navigation.js'
import { createReliableNotification } from '../services/reliable-notifications.js'
import { Types } from 'mongoose'
import { z } from 'zod'
import { uploadDirectory } from '../config/upload-directory.js'
import { env } from '../config/env.js'

const router = Router()
const certificateDirectory = path.join(uploadDirectory, 'certificates')
const logoPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../client/public/techsprout-logo.png',
)
fs.mkdirSync(certificateDirectory, { recursive: true })

const eligibleInternshipStatuses = ['Selected', 'Hired'] as const
const batchCertificateSchema = z
  .object({
    internshipId: z.string().regex(/^[a-f\d]{24}$/i),
    studentIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1).max(100),
  })
  .strict()
  .refine((body) => new Set(body.studentIds).size === body.studentIds.length, {
    message: 'Select each student only once.',
    path: ['studentIds'],
  })

async function ensureCertificatePdf(certificateId: string) {
  const certificate = await Certificate.findOne({ certificateId }).populate('user', 'name email')
  if (
    !certificate ||
    certificate.revokedAt ||
    ['PendingApproval', 'Rejected'].includes(certificate.status ?? '')
  ) {
    return null
  }

  const filename = `${certificateId}.pdf`
  const filePath = path.join(certificateDirectory, filename)
  if (!fs.existsSync(filePath)) {
    const internship =
      certificate.type === 'Internship'
        ? await Internship.findById(certificate.referenceId).select('title company').lean()
        : null
    await new Promise<void>((resolve, reject) => {
      const document = new PDFDocument({ size: 'A4', margin: 72 })
      const stream = fs.createWriteStream(filePath)
      document.pipe(stream)
      document.rect(36, 36, 523, 770).stroke('#6D28D9')
      if (fs.existsSync(logoPath)) {
        document.image(logoPath, 125, 68, { fit: [345, 125], align: 'center' })
        document.moveDown(8)
      } else {
        document.moveDown(3)
        document.fontSize(18).fillColor('#4C1D95').text('LogicTechSprout Growth', {
          align: 'center',
        })
      }
      document.moveDown(2)
      document
        .fontSize(28)
        .fillColor('#1E1B4B')
        .text('Certificate of Achievement', { align: 'center' })
      document.moveDown(2)
      const userName =
        typeof certificate.user === 'object' && 'name' in certificate.user
          ? String(certificate.user.name)
          : 'Learner'
      document
        .fontSize(16)
        .fillColor('#6B7280')
        .text('This certificate is proudly presented to', { align: 'center' })
      document.moveDown()
      document.fontSize(24).fillColor('#6D28D9').text(userName, { align: 'center' })
      document.moveDown()
      if (certificate.type === 'Internship') {
        document
          .fontSize(16)
          .fillColor('#1E1B4B')
          .text(
            `for outstanding achievement in ${internship?.title ?? 'the internship program'}${internship?.company ? ` at ${internship.company}` : ''}`,
            { align: 'center' },
          )
        document.moveDown()
      }
      document
        .fontSize(14)
        .fillColor('#1E1B4B')
        .text(`Certificate ID: ${certificate.certificateId}`, { align: 'center' })
      document.moveDown()
      document.text(`Issued on ${certificate.issuedAt.toLocaleDateString('en-IN')}`, {
        align: 'center',
      })
      document.end()
      stream.on('finish', () => resolve())
      stream.on('error', reject)
    })
    certificate.pdfUrl = `/uploads/certificates/${filename}`
    await certificate.save()
  }
  return { certificate, filePath }
}

router.get(
  '/admin/certificates/internships',
  authenticate,
  authorizeRoles('Admin', 'SuperAdmin'),
  requireNavigation('adminCertificates'),
  requirePermission('certificates', 'create'),
  async (_request, response, next) => {
    try {
      const internships = await Internship.find().select('title company').sort({ title: 1 }).lean()
      response.json({
        success: true,
        data: internships.map((internship) => ({
          id: String(internship._id),
          title: internship.title,
          company: internship.company,
        })),
        message: 'Internships loaded.',
      })
    } catch (error) {
      next(error)
    }
  },
)

router.get(
  '/admin/certificates/internships/:internshipId/students',
  authenticate,
  authorizeRoles('Admin', 'SuperAdmin'),
  requireNavigation('adminCertificates'),
  requirePermission('certificates', 'create'),
  async (request, response, next) => {
    try {
      const { internshipId } = request.params
      if (!isValidObjectId(internshipId)) {
        response.status(400).json({ success: false, data: null, message: 'Invalid internship ID.' })
        return
      }
      const internship = await Internship.exists({ _id: internshipId })
      if (!internship) {
        response.status(404).json({ success: false, data: null, message: 'Internship not found.' })
        return
      }
      const applications = await Application.find({
        targetType: 'internship',
        target: internshipId,
        status: { $in: eligibleInternshipStatuses },
      })
        .select('user')
        .lean()
      const applicantIds = applications.map(({ user }) => user)
      const [evaluations, users] = await Promise.all([
        InternshipEvaluation.find({
          internship: internshipId,
          user: { $in: applicantIds },
          rank: { $in: [1, 2, 3] },
        })
          .select('user rank')
          .lean(),
        User.find({ _id: { $in: applicantIds }, status: 'Active' })
          .select('name email')
          .sort({ name: 1 })
          .lean(),
      ])
      const existing = await Certificate.find({
        type: 'Internship',
        referenceId: internshipId,
        user: { $in: users.map(({ _id }) => _id) },
      })
        .select('user')
        .lean()
      const ranks = new Map(evaluations.map(({ user, rank }) => [String(user), rank]))
      const issued = new Set(existing.map(({ user }) => String(user)))
      response.json({
        success: true,
        data: users
          .filter(({ _id }) => ranks.has(String(_id)) && !issued.has(String(_id)))
          .map(({ _id, name, email }) => ({
            id: String(_id),
            name,
            email,
            rank: ranks.get(String(_id)),
          })),
        message: 'Eligible interns loaded.',
      })
    } catch (error) {
      next(error)
    }
  },
)

router.post(
  '/admin/certificates/batch',
  authenticate,
  authorizeRoles('Admin', 'SuperAdmin'),
  requireNavigation('adminCertificates'),
  requirePermission('certificates', 'create'),
  async (request, response, next) => {
    try {
      const body = batchCertificateSchema.parse(request.body)
      const internship = await Internship.findById(body.internshipId).select('title').lean()
      if (!internship) {
        response.status(404).json({ success: false, data: null, message: 'Internship not found.' })
        return
      }

      const studentIds = body.studentIds.map((id) => new Types.ObjectId(id))
      const [applications, evaluations, users, existing] = await Promise.all([
        Application.find({
          user: { $in: studentIds },
          targetType: 'internship',
          target: body.internshipId,
          status: { $in: eligibleInternshipStatuses },
        })
          .select('user')
          .lean(),
        InternshipEvaluation.find({
          user: { $in: studentIds },
          internship: body.internshipId,
          rank: { $in: [1, 2, 3] },
        })
          .select('user')
          .lean(),
        User.find({ _id: { $in: studentIds }, status: 'Active' }).select('_id').lean(),
        Certificate.find({
          user: { $in: studentIds },
          type: 'Internship',
          referenceId: body.internshipId,
        })
          .select('user')
          .lean(),
      ])
      const eligible = new Set([
        ...applications.map(({ user }) => String(user)),
      ].filter((userId) => evaluations.some((evaluation) => String(evaluation.user) === userId)
        && users.some((user) => String(user._id) === userId)))
      const existingIds = new Set(existing.map(({ user }) => String(user)))
      const ineligible = body.studentIds.filter((id) => !eligible.has(id))
      if (ineligible.length) {
        response.status(409).json({
          success: false,
          data: null,
          message: 'Every selected student must be an active Selected/Hired intern with a top-three rank.',
        })
        return
      }
      if (body.studentIds.some((id) => existingIds.has(id))) {
        response.status(409).json({
          success: false,
          data: null,
          message: 'A certificate already exists for one or more selected students.',
        })
        return
      }

      const issuedAt = new Date()
      const actorId = new Types.ObjectId(request.auth!.userId)
      const certificates = await Certificate.insertMany(
        studentIds.map((user) => ({
          user,
          type: 'Internship' as const,
          referenceId: new Types.ObjectId(body.internshipId),
          certificateId: `TS-${issuedAt.getFullYear()}-${randomBytes(4).toString('hex').toUpperCase()}`,
          issuedAt,
          template: 'default',
          status: 'Approved' as const,
          approvedBy: actorId,
          approvedAt: issuedAt,
        })),
      )

      const emailResults = await Promise.all(
        certificates.map(async (certificate) => {
          try {
            const pdf = await ensureCertificatePdf(certificate.certificateId)
            if (!pdf) throw new Error('The certificate PDF could not be generated.')
            const verifyUrl = new URL(`/verify/${certificate.certificateId}`, env.FRONTEND_URL)
            const delivery = await createReliableNotification(
              String(certificate.user),
              'Internship certificate issued',
              `Your certificate for ${internship.title} is ready. Download and verify it here: ${verifyUrl}`,
              'Your TechSprout internship certificate is ready',
              [
                {
                  filename: `${certificate.certificateId}.pdf`,
                  relativePath: path.relative(uploadDirectory, pdf.filePath),
                },
              ],
            )
            return { sent: delivery.emailSent, error: delivery.emailError }
          } catch (error) {
            const message =
              error instanceof Error ? error.message : 'Certificate email delivery failed.'
            console.error(`Certificate email failed for ${certificate.certificateId}:`, error)
            return { sent: false, error: message }
          }
        }),
      )

      try {
        await AuditLog.create({
          actor: actorId,
          action: 'INTERNSHIP_CERTIFICATES_ISSUED',
          resource: 'certificates',
          details: {
            internshipId: body.internshipId,
            certificateIds: certificates.map(({ certificateId }) => certificateId),
          },
        })
      } catch (error) {
        console.error('Internship certificate batch audit record failed:', error)
      }

      const emailSent = emailResults.filter(({ sent }) => sent).length
      const emailFailed = emailResults.length - emailSent
      response.status(201).json({
        success: true,
        data: { certificates, emailSent, emailFailed },
        message:
          emailFailed === 0
            ? `${certificates.length} internship certificate(s) issued; email notification sent to all selected students.`
            : `${certificates.length} internship certificate(s) issued; ${emailFailed} email(s) need retry.`,
      })
    } catch (error) {
      next(error)
    }
  },
)

router.get(
  '/certificates/verify/:certificateId',
  requireNavigation('studentCertificates'),
  async (request: Request<{ certificateId: string }>, response, next) => {
    try {
      const result = await ensureCertificatePdf(request.params.certificateId)
      if (!result) {
        response
          .status(404)
          .json({ success: false, data: null, message: 'Certificate not found or revoked.' })
        return
      }
      response.json({
        success: true,
        data: {
          certificateId: result.certificate.certificateId,
          type: result.certificate.type,
          issuedAt: result.certificate.issuedAt,
          pdfUrl: result.certificate.pdfUrl,
        },
        message: 'Certificate verified.',
      })
    } catch (error) {
      next(error)
    }
  },
)

router.get(
  '/certificates/:certificateId/pdf',
  requireNavigation('studentCertificates'),
  async (request: Request<{ certificateId: string }>, response, next) => {
    try {
      const result = await ensureCertificatePdf(request.params.certificateId)
      if (!result) {
        response
          .status(404)
          .json({ success: false, data: null, message: 'Certificate not found or revoked.' })
        return
      }
      response.download(result.filePath, `${result.certificate.certificateId}.pdf`)
    } catch (error) {
      next(error)
    }
  },
)

router.post(
  '/admin/certificates/:id/approve',
  authenticate,
  authorizeRoles('SuperAdmin'),
  requireNavigation('adminCertificates'),
  async (request, response, next) => {
    try {
      const certificate = await Certificate.findOne({
        _id: request.params.id,
        status: 'PendingApproval',
        revokedAt: { $exists: false },
      })
      if (!certificate) {
        response.status(404).json({
          success: false,
          data: null,
          message: 'Pending certificate approval not found.',
        })
        return
      }
      if (certificate.type === 'Internship') {
        const [eligibleApplication, evaluation] = await Promise.all([
          Application.exists({
            user: certificate.user,
            targetType: 'internship',
            target: certificate.referenceId,
            status: { $in: ['Selected', 'Hired'] },
          }),
          InternshipEvaluation.findOne({
            user: certificate.user,
            internship: certificate.referenceId,
            rank: { $in: [1, 2, 3] },
          }).select('_id'),
        ])
        if (!eligibleApplication || !evaluation) {
          certificate.status = 'Rejected'
          certificate.approvalFeedback =
            'The intern must remain selected and hold a current manually assigned top-three rank.'
          await certificate.save()
          response.status(409).json({
            success: false,
            data: null,
            message: certificate.approvalFeedback,
          })
          return
        }
      }
      certificate.status = 'Approved'
      certificate.approvedBy = new Types.ObjectId(request.auth!.userId)
      certificate.approvedAt = new Date()
      certificate.approvalFeedback = undefined
      await certificate.save()
      let message = 'Certificate approved and made available for verification.'
      const delivery = await createReliableNotification(
        String(certificate.user),
        'Internship certificate approved',
        `Your certificate ${certificate.certificateId} is approved and ready to verify.`,
        'Your TechSprout internship certificate is approved',
      )
      if (delivery.emailError && delivery.emailError !== 'Notifications are disabled.') {
        message += ` Notification email needs retry: ${delivery.emailError}`
      }
      try {
        await AuditLog.create({
          actor: request.auth!.userId,
          action: 'CERTIFICATE_APPROVED',
          resource: 'certificates',
          details: { certificateId: certificate.certificateId },
        })
      } catch (error) {
        console.error(`Certificate approval audit record failed for ${certificate.id}:`, error)
        message += ' The audit record could not be saved.'
      }
      response.json({ success: true, data: certificate, message })
    } catch (error) {
      next(error)
    }
  },
)

router.post(
  '/admin/certificates/:id/reject',
  authenticate,
  authorizeRoles('SuperAdmin'),
  requireNavigation('adminCertificates'),
  async (request, response, next) => {
    try {
      const body = z
        .object({ feedback: z.string().trim().min(3).max(1000) })
        .strict()
        .parse(request.body)
      const certificate = await Certificate.findOne({
        _id: request.params.id,
        status: 'PendingApproval',
        revokedAt: { $exists: false },
      })
      if (!certificate) {
        response.status(404).json({
          success: false,
          data: null,
          message: 'Pending certificate approval not found.',
        })
        return
      }
      certificate.status = 'Rejected'
      certificate.approvalFeedback = body.feedback
      await certificate.save()
      let message = 'Internship certificate request rejected.'
      const delivery = await createReliableNotification(
        String(certificate.user),
        'Internship certificate request update',
        `Your certificate request was not approved. ${body.feedback}`,
        'Update to your TechSprout internship certificate request',
      )
      if (delivery.emailError && delivery.emailError !== 'Notifications are disabled.') {
        message += ` Notification email needs retry: ${delivery.emailError}`
      }
      try {
        await AuditLog.create({
          actor: request.auth!.userId,
          action: 'CERTIFICATE_REJECTED',
          resource: 'certificates',
          details: { certificateId: certificate.certificateId, feedback: body.feedback },
        })
      } catch (error) {
        console.error(`Certificate rejection audit record failed for ${certificate.id}:`, error)
        message += ' The audit record could not be saved.'
      }
      response.json({ success: true, data: certificate, message })
    } catch (error) {
      next(error)
    }
  },
)

router.post(
  '/admin/certificates/:id/resend',
  authenticate,
  authorizeRoles('Admin', 'SuperAdmin'),
  requireNavigation('adminCertificates'),
  requirePermission('certificates', 'update'),
  async (request, response, next) => {
    try {
      const certificate = await Certificate.findById(request.params.id).populate(
        'user',
        'name email',
      )
      if (!certificate) {
        response.status(404).json({ success: false, data: null, message: 'Certificate not found.' })
        return
      }
      if (certificate.revokedAt || ['PendingApproval', 'Rejected'].includes(certificate.status ?? '')) {
        response.status(409).json({
          success: false,
          data: null,
          message: 'Only approved, active certificates can be resent.',
        })
        return
      }
      const pdf = await ensureCertificatePdf(certificate.certificateId)
      if (!pdf) {
        response.status(409).json({
          success: false,
          data: null,
          message: 'The certificate PDF is not available until approval.',
        })
        return
      }
      const user = await User.findById(certificate.user).select('name email')
      if (user) {
        const delivery = await createReliableNotification(
          String(user._id),
          'Certificate issued',
          `Your certificate ${certificate.certificateId} is ready to download.`,
          'Your TechSprout certificate is ready',
          [
            {
              filename: `${certificate.certificateId}.pdf`,
              relativePath: path.relative(uploadDirectory, pdf.filePath),
            },
          ],
        )
        response.json({
          success: true,
          data: certificate,
          message: delivery.emailSent
            ? 'Certificate email sent.'
            : `Certificate is ready, but email delivery failed: ${delivery.emailError ?? 'Notifications are disabled.'}`,
        })
        return
      }
      response.json({ success: true, data: certificate, message: 'Certificate resent.' })
    } catch (error) {
      next(error)
    }
  },
)

export default router
