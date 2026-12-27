import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import PDFDocument from 'pdfkit'
import { offerLetterDirectory } from '../config/private-file-directory.js'
import { Application, Internship, Notification, OfferLetter, User } from '../models/index.js'
import { sendOfferLetterEmail } from './mailer.js'

const logoPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../client/public/techsprout-logo.png',
)

function formatDate(value: Date | undefined) {
  return value
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'UTC' }).format(value)
    : 'To be confirmed'
}

async function writeOfferLetterPdf(
  filePath: string,
  offerLetterId: string,
  studentName: string,
  studentEmail: string,
  internship: {
    title: string
    company: string
    category: string
    duration: string
    startDate?: Date
    endDate?: Date
  },
) {
  const temporaryPath = `${filePath}.tmp-${randomBytes(6).toString('hex')}`
  try {
    await new Promise<void>((resolve, reject) => {
      const document = new PDFDocument({ size: 'A4', margin: 56 })
      const stream = fs.createWriteStream(temporaryPath, { flags: 'wx' })
      document.on('error', reject)
      stream.on('error', reject)
      stream.on('finish', resolve)
      document.pipe(stream)

      document.roundedRect(32, 32, 531, 778, 16).lineWidth(2).stroke('#6D28D9')
      document.image(logoPath, 203, 54, { fit: [190, 72], align: 'center' })
      document.moveDown(6)
      document
        .fontSize(25)
        .fillColor('#1E1B4B')
        .text('INTERNSHIP OFFER LETTER', { align: 'center' })
      document.moveDown(1)
      document
        .fontSize(10)
        .fillColor('#6B7280')
        .text(`Offer ID: ${offerLetterId}`, { align: 'center' })
      document.moveDown(2)
      document.fontSize(12).fillColor('#1E1B4B').text(`Dear ${studentName},`)
      document.moveDown()
      document
        .fontSize(12)
        .fillColor('#374151')
        .text(
          `We are pleased to offer you an internship with ${internship.company} as a ${internship.title}.`,
          { lineGap: 5 },
        )
      document.moveDown()
      document.fontSize(11).fillColor('#1E1B4B').text('Internship details', { underline: true })
      document.moveDown(0.5)
      const details: [string, string][] = [
        ['Intern', studentName],
        ['Registered email', studentEmail],
        ['Domain', internship.category],
        ['Duration', internship.duration],
        ['Start date', formatDate(internship.startDate)],
        ['End date', formatDate(internship.endDate)],
        ['Organization', internship.company],
      ]
      for (const [label, value] of details) {
        document.fontSize(10).fillColor('#6B7280').text(`${label}: `, { continued: true })
        document.fontSize(10).fillColor('#1E1B4B').text(value)
        document.moveDown(0.35)
      }
      document.moveDown()
      document
        .fontSize(11)
        .fillColor('#374151')
        .text(
          'We look forward to welcoming you to the program. Further onboarding details will be shared through your TechSprout dashboard.',
          { lineGap: 5 },
        )
      document.moveDown(3)
      document.fontSize(11).fillColor('#1E1B4B').text('____________________________')
      document.fontSize(10).text('Authorized Signatory')
      document.fontSize(10).text('TechSprout')
      document.moveDown(2)
      document
        .fontSize(8)
        .fillColor('#6B7280')
        .text(`This letter is issued electronically. Reference: ${offerLetterId}`, {
          align: 'center',
        })
      document.end()
    })
    try {
      await fs.promises.rename(temporaryPath, filePath)
    } catch (error) {
      if (!fs.existsSync(filePath)) throw error
      await fs.promises.rm(temporaryPath, { force: true })
    }
  } catch (error) {
    await fs.promises.rm(temporaryPath, { force: true })
    throw error
  }
}

export async function issueOfferLetterForApplication(applicationId: string, generatedBy: string) {
  const application = await Application.findOne({ _id: applicationId, targetType: 'internship' })
  if (!application) throw new Error('Internship application not found.')
  if (application.status !== 'Selected') {
    throw new Error('Select the applicant before generating an offer letter.')
  }

  const [internship, student] = await Promise.all([
    Internship.findById(application.target).lean(),
    User.findById(application.user).select('name email').lean(),
  ])
  if (!internship) throw new Error('Internship was not found.')
  if (!student) throw new Error('The selected student account was not found.')

  let offerLetter = await OfferLetter.findOne({ application: application._id })
  let created = false
  if (!offerLetter) {
    const offerLetterId = `TS-OFFER-${new Date().getFullYear()}-${randomBytes(4)
      .toString('hex')
      .toUpperCase()}`
    try {
      offerLetter = await OfferLetter.create({
        application: application._id,
        internship: internship._id,
        user: student._id,
        generatedBy,
        offerLetterId,
        fileName: `${offerLetterId}.pdf`,
      })
      created = true
    } catch (error) {
      if (!(typeof error === 'object' && error !== null && 'code' in error && error.code === 11000)) {
        throw error
      }
      offerLetter = await OfferLetter.findOne({ application: application._id })
      if (!offerLetter) throw error
    }
  }

  if (offerLetter.revokedAt) {
    offerLetter.revokedAt = undefined
    await offerLetter.save()
  }

  const filePath = path.join(offerLetterDirectory, offerLetter.fileName)
  if (!fs.existsSync(filePath)) {
    await writeOfferLetterPdf(
      filePath,
      offerLetter.offerLetterId,
      student.name,
      student.email,
      internship,
    )
  }

  let emailSent = offerLetter.deliveryStatus === 'Sent'
  let emailError: string | undefined
  let notificationCreated = !created
  if (created) {
    try {
      await Notification.create({
        user: student._id,
        title: 'Internship offer letter ready',
        body: `Your offer letter for ${internship.title} is ready to view and download.`,
      })
      notificationCreated = true
    } catch (error) {
      console.error('Offer letter notification failed:', error)
      notificationCreated = false
    }
  }

  if (!emailSent) {
    try {
      emailSent = await sendOfferLetterEmail(
        student.email,
        offerLetter.offerLetterId,
        internship.title,
        filePath,
      )
      if (!emailSent) emailError = 'SMTP is not configured.'
    } catch (error) {
      emailError = error instanceof Error ? error.message : 'Offer letter email delivery failed.'
      console.error('Offer letter email failed:', error)
    }
    offerLetter.deliveryStatus = emailSent ? 'Sent' : 'Failed'
    offerLetter.deliveryError = emailError
    offerLetter.attemptCount += 1
    offerLetter.sentAt = emailSent ? new Date() : undefined
    await offerLetter.save()
  }

  return { offerLetter, created, emailSent, emailError, notificationCreated }
}

export async function retryOfferLetterDelivery(offerLetterId: string) {
  const offerLetter = await OfferLetter.findById(offerLetterId)
  if (!offerLetter) throw new Error('Offer letter not found.')
  if (offerLetter.revokedAt) throw new Error('This offer letter has been revoked.')

  const [application, internship, student] = await Promise.all([
    Application.findById(offerLetter.application),
    Internship.findById(offerLetter.internship).lean(),
    User.findById(offerLetter.user).select('name email').lean(),
  ])
  if (!application || !['Selected', 'Hired'].includes(application.status)) {
    throw new Error('The student must remain selected or hired to resend this offer.')
  }
  if (!internship || !student) throw new Error('Offer letter recipient or internship was not found.')

  const filePath = path.join(offerLetterDirectory, offerLetter.fileName)
  if (!fs.existsSync(filePath)) {
    await writeOfferLetterPdf(
      filePath,
      offerLetter.offerLetterId,
      student.name,
      student.email,
      internship,
    )
  }

  let sent = false
  let deliveryError: string | undefined
  try {
    sent = await sendOfferLetterEmail(
      student.email,
      offerLetter.offerLetterId,
      internship.title,
      filePath,
    )
    if (!sent) deliveryError = 'SMTP is not configured.'
  } catch (error) {
    deliveryError = error instanceof Error ? error.message : 'Offer letter email delivery failed.'
    console.error('Offer letter retry failed:', error)
  }
  offerLetter.deliveryStatus = sent ? 'Sent' : 'Failed'
  offerLetter.deliveryError = deliveryError
  offerLetter.attemptCount += 1
  offerLetter.sentAt = sent ? new Date() : undefined
  await offerLetter.save()
  return { offerLetter, emailSent: sent, emailError: deliveryError }
}
