import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { once } from 'node:events'
import express from 'express'
import type { AddressInfo } from 'node:net'
import type { Request, Response } from 'express'
import test from 'node:test'
import { Types } from 'mongoose'
import { Application } from '../src/models/application.model.js'
import { Internship } from '../src/models/internship.model.js'
import { OfferLetter } from '../src/models/offer-letter.model.js'
import { InternshipTask } from '../src/models/internship-task.model.js'
import { InternshipSubmission } from '../src/models/internship-submission.model.js'
import { InternshipEvaluation } from '../src/models/internship-evaluation.model.js'
import { Certificate } from '../src/models/certificate.model.js'
import { NotificationDelivery } from '../src/models/notification-delivery.model.js'
import { User } from '../src/models/user.model.js'
import { getAuthCookieOptions, login } from '../src/controllers/auth.controller.js'
import { resolveEmailAttachments } from '../src/services/reliable-notifications.js'
import { sendEmail } from '../src/services/mailer.js'
import { serveFrontend } from '../src/config/frontend-static.js'
import { listingOwnerScope, listingRecordFilter } from '../src/services/listing-ownership.js'
import { assertSeedAllowed } from '../src/seed/seed-safety.js'
import { registerSchema, verifyEmailSchema } from '../src/validators/auth.validators.js'
import { env } from '../src/config/env.js'

test('Resend delivers email through its HTTPS API, including attachments', async () => {
  const originalApiKey = env.RESEND_API_KEY
  const originalFetch = globalThis.fetch
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'techsprout-mailer-'))
  const attachmentPath = path.join(directory, 'offer.pdf')
  await fs.writeFile(attachmentPath, 'test-pdf')
  env.RESEND_API_KEY = 're_test_key'
  let requestBody: Record<string, unknown> | undefined
  globalThis.fetch = async (input, init) => {
    assert.equal(String(input), 'https://api.resend.com/emails')
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer re_test_key')
    requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>
    return Response.json({ id: 'resend-message-id' })
  }

  try {
    const sent = await sendEmail({
      to: 'person@example.com',
      subject: 'Test email',
      text: 'Test body',
      html: '<p>Test body</p>',
      attachments: [{ filename: 'offer.pdf', path: attachmentPath }],
    })

    assert.equal(sent, true)
    assert.deepEqual(requestBody, {
      from: env.MAIL_FROM,
      to: ['person@example.com'],
      subject: 'Test email',
      text: 'Test body',
      html: '<p>Test body</p>',
      attachments: [{ filename: 'offer.pdf', content: Buffer.from('test-pdf').toString('base64') }],
    })
  } finally {
    env.RESEND_API_KEY = originalApiKey
    globalThis.fetch = originalFetch
    await fs.rm(directory, { recursive: true, force: true })
  }
})

test('Resend HTTP errors fail email delivery explicitly', async () => {
  const originalApiKey = env.RESEND_API_KEY
  const originalFetch = globalThis.fetch
  env.RESEND_API_KEY = 're_test_key'
  globalThis.fetch = async () => new Response('rejected', { status: 422 })

  try {
    await assert.rejects(
      sendEmail({
        to: 'person@example.com',
        subject: 'Test email',
        text: 'Test body',
        html: '<p>Test body</p>',
      }),
      /Resend rejected email \(HTTP 422\)/,
    )
  } finally {
    env.RESEND_API_KEY = originalApiKey
    globalThis.fetch = originalFetch
  }
})

test('production frontend serves dist assets and SPA routes without exposing development files', async (context) => {
  const distDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'techsprout-dist-'))
  await fs.mkdir(path.join(distDirectory, 'assets'))
  await fs.writeFile(path.join(distDirectory, 'index.html'), '<main>built frontend</main>')
  await fs.writeFile(path.join(distDirectory, 'assets', 'app.js'), 'built asset')

  const app = express()
  app.get('/api/health', (_request, response) => {
    response.json({ success: true })
  })
  app.use('/api/v1', (_request, response) => {
    response.status(404).json({ success: false, message: 'API route not found.' })
  })
  serveFrontend(app, distDirectory)

  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  context.after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
    await fs.rm(distDirectory, { recursive: true, force: true })
  })

  const address = server.address() as AddressInfo
  const baseUrl = `http://127.0.0.1:${address.port}`
  const home = await fetch(baseUrl)
  assert.equal(home.status, 200)
  assert.match(await home.text(), /built frontend/)

  const deepLink = await fetch(`${baseUrl}/student/dashboard`)
  assert.equal(deepLink.status, 200)
  assert.match(await deepLink.text(), /built frontend/)

  const asset = await fetch(`${baseUrl}/assets/app.js`)
  assert.equal(asset.status, 200)
  assert.equal(await asset.text(), 'built asset')

  const health = await fetch(`${baseUrl}/api/health`)
  assert.equal(health.status, 200)
  assert.deepEqual(await health.json(), { success: true })

  const missingApi = await fetch(`${baseUrl}/api/v1/not-a-route`)
  assert.equal(missingApi.status, 404)
  assert.deepEqual(await missingApi.json(), {
    success: false,
    message: 'API route not found.',
  })

  const restrictedPaths = [
    '/package.json',
    '/package-lock.json',
    '/vite.config.ts',
    '/tsconfig.json',
    '/.env',
    '/client/.env',
    '/server/.env',
    '/.git/config',
    '/src/main.tsx',
    '/server/src/index.ts',
  ]
  for (const requestPath of restrictedPaths) {
    const response = await fetch(`${baseUrl}${requestPath}`)
    assert.equal(response.status, 404, `${requestPath} should not be served`)
    assert.doesNotMatch(await response.text(), /built frontend|built asset/)
  }
})

test('production seed execution is refused', () => {
  assert.throws(() => assertSeedAllowed('production'), {
    message: 'Demo seeding is disabled in production.',
  })
})

test('development and test seed execution remain available', () => {
  assert.doesNotThrow(() => assertSeedAllowed('development'))
  assert.doesNotThrow(() => assertSeedAllowed('test'))
})

test('recruiter listing scope is limited to the authenticated owner', () => {
  const recruiterId = new Types.ObjectId().toString()
  const ownerScope = listingOwnerScope('Recruiter', recruiterId)
  const recordFilter = listingRecordFilter('Recruiter', recruiterId, 'listing-id')

  assert.equal(String(ownerScope.createdBy), recruiterId)
  assert.equal(String(recordFilter._id), 'listing-id')
  assert.equal(String(recordFilter.createdBy), recruiterId)
})

test('administrator listing access remains global', () => {
  assert.deepEqual(listingOwnerScope('Admin', new Types.ObjectId().toString()), {})
  assert.deepEqual(listingOwnerScope('SuperAdmin', new Types.ObjectId().toString()), {})
})

test('internship documents retain program dates and archived lifecycle state', async () => {
  const internship = new Internship({
    title: 'Frontend Internship',
    company: 'TechSprout',
    description: 'Build accessible production-ready interfaces.',
    skills: ['React', 'TypeScript'],
    eligibility: ['Currently enrolled student'],
    responsibilities: ['Ship reviewed frontend features'],
    duration: '12 weeks',
    startDate: new Date('2027-01-01T00:00:00.000Z'),
    endDate: new Date('2027-03-26T00:00:00.000Z'),
    mode: 'Remote',
    compensationType: 'Paid',
    stipend: 'INR 15,000 per month',
    category: 'Frontend',
    openings: 2,
    deadline: new Date('2026-12-20T00:00:00.000Z'),
    status: 'Archived',
    createdBy: new Types.ObjectId(),
  })

  await internship.validate()
  assert.deepEqual(internship.eligibility, ['Currently enrolled student'])
  assert.equal(internship.compensationType, 'Paid')
})

test('internship applications retain server-side profile snapshots and selected status', async () => {
  const application = new Application({
    user: new Types.ObjectId(),
    targetType: 'internship',
    target: new Types.ObjectId(),
    applicantSnapshot: {
      name: 'Student Example',
      email: 'student@example.test',
      phone: '+911234567890',
      collegeName: 'TechSprout University',
      degree: 'B.Tech',
      graduationYear: '2027',
      skills: ['React', 'TypeScript'],
      resumeUrl: '/uploads/student-resume.pdf',
    },
    whyInterested: 'I want to work on practical accessibility improvements.',
    relevantProjects: 'Built an accessible course catalogue.',
    status: 'Selected',
  })

  await application.validate()
  assert.equal(application.applicantSnapshot?.email, 'student@example.test')
  assert.equal(application.status, 'Selected')
})

test('offer letters are unique per application and support revocation', async () => {
  const offerLetter = new OfferLetter({
    application: new Types.ObjectId(),
    internship: new Types.ObjectId(),
    user: new Types.ObjectId(),
    generatedBy: new Types.ObjectId(),
    offerLetterId: 'TS-OFFER-2026-AB12CD34',
    fileName: 'TS-OFFER-2026-AB12CD34.pdf',
  })

  await offerLetter.validate()
  assert.equal(offerLetter.deliveryStatus, 'Pending')
  assert.equal(offerLetter.revokedAt, undefined)
  assert.equal(
    OfferLetter.schema.indexes().some(
      ([keys, options]) => keys.application === 1 && options.unique === true,
    ),
    true,
  )

  offerLetter.revokedAt = new Date()
  await offerLetter.validate()
  assert.ok(offerLetter.revokedAt)
})

test('internship tasks retain private attachment metadata and cohort assignments', async () => {
  const task = new InternshipTask({
    internship: new Types.ObjectId(),
    title: 'Build a landing page',
    description: 'Create a responsive and accessible landing page.',
    dueAt: new Date('2027-01-20T23:59:59.000Z'),
    assignedUsers: [new Types.ObjectId()],
    createdBy: new Types.ObjectId(),
    attachment: {
      fileName: '9a5cc8ba-1472-4c83-b0c0-47241aa9012d.pdf',
      originalName: 'design-brief.pdf',
      size: 1024,
    },
  })

  await task.validate()
  assert.equal(task.status, 'Published')
  assert.equal(task.assignedUsers.length, 1)
  assert.equal(task.attachment?.originalName, 'design-brief.pdf')
})

test('project submissions are unique per task and track review outcomes', async () => {
  const taskId = new Types.ObjectId()
  const studentId = new Types.ObjectId()
  const submission = new InternshipSubmission({
    task: taskId,
    internship: new Types.ObjectId(),
    user: studentId,
    submissionText: 'Implemented the responsive, accessible internship task.',
    projectUrl: 'https://example.test/project',
    status: 'Needs Changes',
    reviewFeedback: 'Add keyboard focus styles to the menu.',
    reviewedBy: new Types.ObjectId(),
    reviewedAt: new Date(),
    submittedAt: new Date(),
  })

  await submission.validate()
  assert.equal(submission.status, 'Needs Changes')
  assert.equal(
    InternshipSubmission.schema.indexes().some(
      ([keys, options]) => keys.user === 1 && keys.task === 1 && options.unique === true,
    ),
    true,
  )
})

test('internship evaluations support consistent scores and unique manual top-three ranks', async () => {
  const internshipId = new Types.ObjectId()
  const evaluation = new InternshipEvaluation({
    internship: internshipId,
    user: new Types.ObjectId(),
    evaluatedBy: new Types.ObjectId(),
    criteria: { quality: 8, timeliness: 9, communication: 7, initiative: 10 },
    score: 85,
    feedback: 'Reliable delivery.',
    rank: 1,
  })

  await evaluation.validate()
  assert.equal(evaluation.rank, 1)
  assert.equal(
    InternshipEvaluation.schema.indexes().some(
      ([keys, options]) =>
        keys.internship === 1 &&
        keys.rank === 1 &&
        options.unique === true &&
        Boolean(options.partialFilterExpression),
    ),
    true,
  )
})

test('internship certificates retain explicit approval and reviewer state', async () => {
  const certificate = new Certificate({
    user: new Types.ObjectId(),
    type: 'Internship',
    referenceId: new Types.ObjectId(),
    certificateId: 'TS-2026-AB12CD34',
    status: 'PendingApproval',
    approvalRequestedBy: new Types.ObjectId(),
  })

  await certificate.validate()
  assert.equal(certificate.status, 'PendingApproval')
  assert.equal(certificate.approvedAt, undefined)
  certificate.status = 'Approved'
  certificate.approvedBy = new Types.ObjectId()
  certificate.approvedAt = new Date()
  await certificate.validate()
  assert.ok(certificate.approvedAt)
})

test('notification email delivery records preserve retry status and cap attempts', async () => {
  const delivery = new NotificationDelivery({
    notification: new Types.ObjectId(),
    user: new Types.ObjectId(),
    emailSubject: 'Your application update',
    status: 'Failed',
    attemptCount: 2,
    deliveryError: 'SMTP is not configured.',
    lastAttemptAt: new Date(),
    emailAttachments: [
      { filename: 'TS-2026-AB12CD34.pdf', relativePath: 'certificates/TS-2026-AB12CD34.pdf' },
    ],
  })

  await delivery.validate()
  assert.equal(delivery.status, 'Failed')
  assert.equal(delivery.attemptCount, 2)
  assert.equal(delivery.emailSubject, 'Your application update')
  assert.equal(delivery.emailAttachments?.[0]?.filename, 'TS-2026-AB12CD34.pdf')
})

test('email attachments stay inside the uploads directory', () => {
  assert.equal(
    resolveEmailAttachments([
      { filename: 'certificate.pdf', relativePath: 'certificates/certificate.pdf' },
    ]).length,
    1,
  )
  assert.throws(() =>
    resolveEmailAttachments([{ filename: 'private.txt', relativePath: '../private.txt' }]),
  )
})

test('public registration requires a well-formed email address', () => {
  const registration = {
    name: 'Test Student',
    email: 'ram@gmail.com',
    password: 'secure-password',
    role: 'Student',
  }
  assert.equal(registerSchema.safeParse({ ...registration, email: 'ram@' }).success, false)
  assert.equal(registerSchema.safeParse(registration).success, true)
  assert.equal(
    registerSchema.safeParse({ ...registration, email: ' RAM@GMAIL.COM ' }).data?.email,
    'ram@gmail.com',
  )
})

test('email verification accepts only a six-digit OTP or a legacy secure token', () => {
  const email = 'ram@gmail.com'
  assert.equal(verifyEmailSchema.safeParse({ email, code: '123456' }).success, true)
  assert.equal(verifyEmailSchema.safeParse({ email, code: '12345' }).success, false)
  assert.equal(
    verifyEmailSchema.safeParse({ email, code: '123456', token: 'a'.repeat(64) }).success,
    false,
  )
})

test('auth cookies use Secure and SameSite=None for HTTPS requests', () => {
  const cookieOptions = getAuthCookieOptions(true)

  assert.equal(cookieOptions.access.secure, true)
  assert.equal(cookieOptions.access.sameSite, 'none')
  assert.equal(cookieOptions.refresh.secure, true)
  assert.equal(cookieOptions.refresh.sameSite, 'none')
})

test('users can persist unverified status and login lockout expiry', async () => {
  const lockedUntil = new Date(Date.now() + 10 * 60 * 1000)
  const user = new User({
    name: 'Test Student',
    email: 'ram@gmail.com',
    role: 'Student',
    status: 'Active',
    emailVerified: false,
    emailVerificationTokenHash: 'a'.repeat(64),
    emailVerificationExpires: new Date(Date.now() + 10 * 60 * 1000),
    emailVerificationAttempts: 2,
    failedLoginAttempts: 3,
    loginLockedUntil: lockedUntil,
  })
  await user.validate()
  assert.equal(user.emailVerified, false)
  assert.equal(user.emailVerificationAttempts, 2)
  assert.equal(user.failedLoginAttempts, 3)
  assert.equal(user.loginLockedUntil?.getTime(), lockedUntil.getTime())
})

test('three incorrect passwords lock an account for ten minutes', async (context) => {
  const user = {
    _id: new Types.ObjectId(),
    email: 'ram@gmail.com',
    role: 'Student' as const,
    status: 'Active' as const,
    emailVerified: true,
    passwordHash: await bcrypt.hash('correct-password', 4),
    failedLoginAttempts: 0,
    loginLockedUntil: undefined as Date | undefined,
  }
  const findQuery = { select: async () => user }
  context.mock.method(User, 'findOne', () => findQuery as never)
  context.mock.method(User, 'findOneAndUpdate', (_filter, update) => {
    const stages = update as unknown as Array<{
      $set?: Record<string, unknown>
    }>
    const lockCondition = (
      stages[1]?.$set?.loginLockedUntil as {
        $cond: [{ $gte: [string, number] }, Date, string]
      }
    ).$cond
    assert.equal(lockCondition[0].$gte[1], 3)
    user.failedLoginAttempts += 1
    if (user.failedLoginAttempts >= lockCondition[0].$gte[1]) {
      user.loginLockedUntil = lockCondition[1]
      assert.ok(Math.abs(user.loginLockedUntil.getTime() - Date.now() - 10 * 60 * 1000) < 1000)
    }
    return { select: async () => user } as never
  })

  const attempt = async () => {
    const result: { statusCode: number; body?: { message?: string } } = { statusCode: 200 }
    const response = {
      status(statusCode: number) {
        result.statusCode = statusCode
        return this
      },
      json(body: { message?: string }) {
        result.body = body
        return this
      },
    } as unknown as Response
    await login(
      { body: { email: user.email, password: 'wrong-password', rememberMe: false } } as Request,
      response,
    )
    return result
  }

  assert.equal((await attempt()).statusCode, 401)
  assert.equal((await attempt()).statusCode, 401)
  const thirdAttempt = await attempt()
  assert.equal(thirdAttempt.statusCode, 429)
  assert.match(thirdAttempt.body?.message ?? '', /10 minutes/)
  assert.equal((await attempt()).statusCode, 429)
})
