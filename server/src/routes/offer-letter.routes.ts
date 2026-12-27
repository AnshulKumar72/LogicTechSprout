import { Router } from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { isValidObjectId, Types } from 'mongoose'
import { z } from 'zod'
import { offerLetterDirectory } from '../config/private-file-directory.js'
import { requireNavigation } from '../config/navigation.js'
import { authenticate, authorizeRoles, requirePermission } from '../middleware/auth.js'
import { Application, AuditLog, OfferLetter } from '../models/index.js'
import { issueOfferLetterForApplication, retryOfferLetterDelivery } from '../services/offer-letters.js'

const router = Router()
const bulkOfferSchema = z.object({
  applicationIds: z
    .array(z.string().refine(isValidObjectId, 'Choose a valid application.'))
    .min(1)
    .max(100)
    .transform((ids) => [...new Set(ids)]),
}).strict()

router.post(
  '/admin/offer-letters/bulk',
  authenticate,
  authorizeRoles('Admin', 'SuperAdmin'),
  requireNavigation('adminApplications'),
  requirePermission('applications', 'update'),
  async (request, response, next) => {
    try {
      const { applicationIds } = bulkOfferSchema.parse(request.body)
      const results: {
        applicationId: string
        generated: boolean
        emailStatus?: string
        offerLetterId?: string
        error?: string
      }[] = []

      for (const applicationId of applicationIds) {
        try {
          const application = await Application.findOne({
            _id: applicationId,
            targetType: 'internship',
          })
          if (!application) throw new Error('Internship application not found.')
          if (application.status !== 'Selected') {
            application.status = 'Selected'
            await application.save()
          }
          const result = await issueOfferLetterForApplication(
            applicationId,
            request.auth!.userId,
          )
          results.push({
            applicationId,
            generated: true,
            emailStatus: result.offerLetter.deliveryStatus,
            offerLetterId: result.offerLetter.offerLetterId,
            ...(result.emailError ? { error: result.emailError } : {}),
          })
          try {
            await AuditLog.create({
              actor: new Types.ObjectId(request.auth!.userId),
              action: 'OFFER_LETTER_ISSUED',
              resource: 'offerLetters',
              details: { applicationId, offerLetterId: result.offerLetter.offerLetterId },
            })
          } catch (error) {
            console.error(`Offer letter audit record failed for ${applicationId}:`, error)
            results[results.length - 1].error = 'Offer letter was created, but its audit record failed.'
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Offer letter generation failed.'
          console.error(`Bulk offer letter failed for application ${applicationId}:`, error)
          results.push({ applicationId, generated: false, error: message })
        }
      }

      const failed = results.filter(
        (result) => !result.generated || result.emailStatus === 'Failed' || Boolean(result.error),
      ).length
      response.status(failed ? 207 : 200).json({
        success: failed === 0,
        data: { results, generated: results.filter((result) => result.generated).length, failed },
        message: failed
          ? `${results.length - failed} offer letter(s) generated; ${failed} item(s) need attention.`
          : `${results.length} offer letter(s) generated and delivered.`,
      })
    } catch (error) {
      next(error)
    }
  },
)

router.post(
  '/admin/offer-letters/:id/retry',
  authenticate,
  authorizeRoles('Admin', 'SuperAdmin'),
  requireNavigation('adminApplications'),
  requirePermission('applications', 'update'),
  async (request, response, next) => {
    try {
      const offerLetterMongoId = request.params.id
      if (typeof offerLetterMongoId !== 'string' || !isValidObjectId(offerLetterMongoId)) {
        response.status(404).json({ success: false, data: null, message: 'Offer letter not found.' })
        return
      }
      const result = await retryOfferLetterDelivery(offerLetterMongoId)
      await AuditLog.create({
        actor: new Types.ObjectId(request.auth!.userId),
        action: 'OFFER_LETTER_EMAIL_RETRIED',
        resource: 'offerLetters',
        details: { offerLetterId: String(result.offerLetter._id), deliveryStatus: result.offerLetter.deliveryStatus },
      })
      response.json({
        success: result.emailSent,
        data: result.offerLetter,
        message: result.emailSent
          ? 'Offer letter email sent.'
          : `Offer letter remains available, but email delivery failed: ${result.emailError ?? 'SMTP is not configured.'}`,
      })
    } catch (error) {
      next(error)
    }
  },
)

router.get(
  '/offer-letters/:id/pdf',
  authenticate,
  authorizeRoles('Student', 'Admin', 'SuperAdmin'),
  (request, response, next) => {
    if (request.auth?.role === 'Student') {
      next()
      return
    }
    requirePermission('applications', 'read')(request, response, next)
  },
  async (request, response) => {
    if (!isValidObjectId(request.params.id)) {
      response.status(404).json({ success: false, data: null, message: 'Offer letter not found.' })
      return
    }
    const offerLetter = await OfferLetter.findById(request.params.id)
    if (
      !offerLetter ||
      offerLetter.revokedAt ||
      (request.auth!.role === 'Student' && String(offerLetter.user) !== request.auth!.userId) ||
      !/^[A-Z0-9-]+\.pdf$/.test(offerLetter.fileName)
    ) {
      response.status(404).json({ success: false, data: null, message: 'Offer letter not found.' })
      return
    }
    const filePath = path.join(offerLetterDirectory, offerLetter.fileName)
    if (!fs.existsSync(filePath)) {
      response.status(404).json({ success: false, data: null, message: 'Offer letter PDF not found.' })
      return
    }
    response.setHeader('Cache-Control', 'private, no-store')
    response.setHeader('X-Content-Type-Options', 'nosniff')
    if (request.query.disposition === 'inline') {
      response.setHeader('Content-Type', 'application/pdf')
      response.setHeader('Content-Disposition', `inline; filename="${offerLetter.fileName}"`)
      response.sendFile(filePath)
      return
    }
    response.download(filePath, offerLetter.fileName)
  },
)

export default router
