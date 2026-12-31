import { randomBytes, randomInt } from 'node:crypto'
import bcrypt from 'bcryptjs'
import type { Request, Response } from 'express'
import { OAuth2Client } from 'google-auth-library'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { hashToken, refreshTokenMatches } from '../middleware/auth.js'
import { EducatorRequest, SystemSetting, User } from '../models/index.js'
import type { UserDocument } from '../models/user.model.js'
import { sendEmailVerificationCode, sendPasswordResetEmail } from '../services/mailer.js'
import { isAuthPortalEnabled } from '../services/auth-portal-settings.js'
import { getProfileCompletion, serializeUser } from '../services/profile-completion.js'
import { createAccessToken, createRefreshToken } from '../services/tokens.js'

const googleClient = new OAuth2Client()
const accessCookieName = 'techsproutAccess'
const refreshCookieName = 'techsproutRefresh'
const refreshCookieMaxAge = 7 * 24 * 60 * 60 * 1000
const loginFailureLimit = 3
const loginLockDurationMs = 10 * 60 * 1000
const emailVerificationResendDelayMs = 60 * 1000
const emailVerificationAttemptLimit = 5

export function getAuthCookieOptions(secureRequest: boolean) {
  const secure = env.NODE_ENV === 'production' || secureRequest
  const sameSite = secure ? 'none' : env.COOKIE_SAME_SITE
  return {
    access: {
      httpOnly: true,
      secure,
      sameSite,
      path: '/api/v1',
      maxAge: 15 * 60 * 1000,
    },
    refresh: {
      httpOnly: true,
      secure,
      sameSite,
      path: '/api/v1/auth',
    },
  }
}

function fallbackName(email: string) {
  const localPart = email.split('@')[0]?.replace(/[._+-]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (!localPart) return 'TechSprout User'
  return localPart
    .split(' ')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

async function ensureUserName(user: UserDocument) {
  if (user.name?.trim()) return
  const name = fallbackName(user.email)
  await User.updateOne({ _id: user._id }, { $set: { name } })
  user.name = name
}

async function issueSession(
  user: UserDocument,
  request: Request,
  response: Response,
  rememberMe = true,
) {
  const accessToken = createAccessToken(user)
  const refreshToken = createRefreshToken(user)
  const refreshTokenHash = hashToken(refreshToken)
  await User.updateOne(
    { _id: user._id },
    { $set: { refreshTokenHash, ...(user.lastLogin ? { lastLogin: user.lastLogin } : {}) } },
  )
  user.refreshTokenHash = refreshTokenHash
  const cookieOptions = getAuthCookieOptions(request.secure)
  response.cookie(accessCookieName, accessToken, cookieOptions.access)
  response.cookie(
    refreshCookieName,
    refreshToken,
    rememberMe ? { ...cookieOptions.refresh, maxAge: refreshCookieMaxAge } : cookieOptions.refresh,
  )
  return { user: serializeUser(user) }
}

async function createEmailVerificationCode(user: UserDocument) {
  const code = String(randomInt(100_000, 1_000_000))
  user.emailVerificationTokenHash = hashToken(code)
  user.emailVerificationExpires = new Date(Date.now() + 10 * 60 * 1000)
  user.emailVerificationSentAt = new Date()
  user.emailVerificationAttempts = 0
  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        emailVerificationTokenHash: user.emailVerificationTokenHash,
        emailVerificationExpires: user.emailVerificationExpires,
        emailVerificationSentAt: user.emailVerificationSentAt,
        emailVerificationAttempts: user.emailVerificationAttempts,
      },
    },
  )
  return code
}

async function sendVerificationEmail(user: UserDocument) {
  const code = await createEmailVerificationCode(user)
  let sent = false
  try {
    sent = await sendEmailVerificationCode(user.email, code)
  } catch (error) {
    const safeError =
      typeof error === 'object' && error !== null
        ? {
            name: 'name' in error ? error.name : undefined,
            code: 'code' in error ? error.code : undefined,
            message: 'message' in error ? error.message : undefined,
            responseCode: 'responseCode' in error ? error.responseCode : undefined,
            command: 'command' in error ? error.command : undefined,
          }
        : { message: String(error) }
    console.error('Email verification delivery failed:', safeError)
  }
  return { sent }
}

function isVerificationResendCoolingDown(user: UserDocument, now: number) {
  return Boolean(
    user.emailVerificationSentAt &&
      now - user.emailVerificationSentAt.getTime() < emailVerificationResendDelayMs,
  )
}

function respondLoginLocked(response: Response, lockedUntil: Date) {
  const minutesRemaining = Math.max(1, Math.ceil((lockedUntil.getTime() - Date.now()) / 60_000))
  response.status(429).json({
    success: false,
    data: null,
    message: `Too many incorrect password attempts. Try again in ${minutesRemaining} minute${minutesRemaining === 1 ? '' : 's'}.`,
  })
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000
}

function respondEmailConflict(response: Response) {
  response.status(409).json({
    success: false,
    data: null,
    message: 'An account with this email already exists. Sign in instead.',
  })
}

type AuthPortal = 'Student' | 'Educator' | 'Recruiter'

function accountMatchesPortal(role: UserDocument['role'], portal?: AuthPortal): boolean {
  return !portal || role === portal
}

export async function register(request: Request, response: Response) {
  const {
    name,
    email,
    password,
    role = 'Student',
    expertise,
    experience,
    demoUrl,
    resumeUrl,
    company,
    website,
    message,
  } = request.body as {
    name: string
    email: string
    password: string
    role?: AuthPortal
    expertise?: string
    experience?: string
    demoUrl?: string
    resumeUrl?: string
    company?: string
    website?: string
    message?: string
  }
  const settings = await SystemSetting.findOne({ key: 'allowRegistrations' }).lean()
  if (settings?.value === false) {
    response
      .status(403)
      .json({ success: false, data: null, message: 'New registrations are currently disabled.' })
    return
  }
  if (!(await isAuthPortalEnabled(role))) {
    response.status(403).json({
      success: false,
      data: null,
      message: `${role} accounts are currently disabled by the Super Admin.`,
    })
    return
  }
  if (await User.exists({ email })) {
    respondEmailConflict(response)
    return
  }
  const passwordHash = await bcrypt.hash(password, 12)
  if (role !== 'Student') {
    let user: UserDocument
    try {
      user = await User.create({
        name,
        email,
        passwordHash,
        role: 'Student',
        status: 'Inactive',
        emailVerified: false,
      })
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        respondEmailConflict(response)
        return
      }
      throw error
    }
    await EducatorRequest.create({
      user: user._id,
      accountType: role,
      name,
      email,
      expertise,
      experience,
      demoUrl,
      resumeUrl,
      company,
      website,
      message,
    })
    const verification = await sendVerificationEmail(user)
    response.status(201).json({
      success: true,
      data: {
        requiresApproval: true,
        role,
        verificationEmailSent: verification.sent,
      },
      message: verification.sent
        ? `Verify your email. Your ${role.toLowerCase()} application will be reviewed after verification.`
        : `Your ${role.toLowerCase()} request is saved, but the verification code could not be sent. Request a new code from the verification page.`,
    })
    return
  }
  let user: UserDocument
  try {
    user = await User.create({
      name,
      email,
      passwordHash,
      role,
      status: 'Active',
      emailVerified: false,
    })
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      respondEmailConflict(response)
      return
    }
    throw error
  }
  const verification = await sendVerificationEmail(user)
  response.status(201).json({
    success: true,
    data: {
      requiresApproval: false,
      verificationEmailSent: verification.sent,
    },
    message: verification.sent
      ? 'Check your email for a 6-digit code. Verify it before signing in.'
      : 'Your registration is saved, but the verification code could not be sent. Request a new code from the verification page.',
  })
}

export async function login(request: Request, response: Response) {
  const { email, password, rememberMe, portal } = request.body as {
    email: string
    password: string
    rememberMe: boolean
    portal?: AuthPortal
  }
  const user = await User.findOne({ email }).select(
    '+passwordHash +refreshTokenHash +failedLoginAttempts +loginLockedUntil',
  )
  const now = new Date()
  if (user?.loginLockedUntil && user.loginLockedUntil > now) {
    respondLoginLocked(response, user.loginLockedUntil)
    return
  }
  if (user?.loginLockedUntil && user.loginLockedUntil <= now) {
    await User.updateOne(
      { _id: user._id, loginLockedUntil: { $lte: now } },
      { $set: { failedLoginAttempts: 0 }, $unset: { loginLockedUntil: 1 } },
    )
    user.failedLoginAttempts = 0
    user.loginLockedUntil = undefined
  }
  if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
    if (user) {
      const lockUntil = new Date(Date.now() + loginLockDurationMs)
      const failureUpdate = [
        {
          $set: {
            failedLoginAttempts: {
              $add: [{ $ifNull: ['$failedLoginAttempts', 0] }, 1],
            },
          },
        },
        {
          $set: {
            loginLockedUntil: {
              $cond: [
                { $gte: ['$failedLoginAttempts', loginFailureLimit] },
                lockUntil,
                '$$REMOVE',
              ],
            },
          },
        },
      ]
      const updatedUser = await User.findOneAndUpdate(
        {
          _id: user._id,
          $or: [{ loginLockedUntil: { $exists: false } }, { loginLockedUntil: { $lte: now } }],
        },
        failureUpdate,
        { new: true, timestamps: false },
      ).select('+failedLoginAttempts +loginLockedUntil')
      if (updatedUser?.loginLockedUntil && updatedUser.loginLockedUntil > now) {
        respondLoginLocked(response, updatedUser.loginLockedUntil)
        return
      }
      if (!updatedUser) {
        const latestUser = await User.findById(user._id).select('+loginLockedUntil')
        if (latestUser?.loginLockedUntil && latestUser.loginLockedUntil > now) {
          respondLoginLocked(response, latestUser.loginLockedUntil)
          return
        }
      }
    }
    response
      .status(401)
      .json({ success: false, data: null, message: 'Email or password is incorrect.' })
    return
  }
  user.failedLoginAttempts = 0
  user.loginLockedUntil = undefined
  if (user.emailVerified === false) {
    response.status(403).json({
      success: false,
      data: null,
      message: 'Verify your email address using the code we sent before signing in.',
    })
    return
  }
  if (!(await isAuthPortalEnabled(user.role))) {
    response.status(403).json({
      success: false,
      data: null,
      message: 'This account role is currently disabled by the Super Admin.',
    })
    return
  }
  if (!accountMatchesPortal(user.role, portal)) {
    response.status(403).json({
      success: false,
      data: null,
      message: 'This account does not have access to the selected portal.',
    })
    return
  }
  if (user.status !== 'Active') {
    response
      .status(403)
      .json({ success: false, data: null, message: 'This account is not active.' })
    return
  }

  await ensureUserName(user)
  user.lastLogin = new Date()
  const data = await issueSession(user, request, response, rememberMe)
  response.json({ success: true, data, message: 'You are signed in.' })
}

export async function googleLogin(request: Request, response: Response) {
  const {
    intent = 'login',
    portal,
    expertise,
    experience,
    demoUrl,
    company,
    website,
    message,
  } = request.body as {
    intent?: 'login' | 'register'
    portal?: AuthPortal
    expertise?: string
    experience?: string
    demoUrl?: string
    company?: string
    website?: string
    message?: string
  }
  if (!env.GOOGLE_CLIENT_ID) {
    response.status(503).json({
      success: false,
      data: null,
      message: 'Google sign-in is not configured for this application.',
    })
    return
  }

  let payload
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: request.body.credential as string,
      audience: env.GOOGLE_CLIENT_ID,
    })
    payload = ticket.getPayload()
  } catch {
    response
      .status(401)
      .json({ success: false, data: null, message: 'Google could not verify this sign-in.' })
    return
  }

  const googleName =
    payload?.name?.trim() ||
    [payload?.given_name?.trim(), payload?.family_name?.trim()].filter(Boolean).join(' ').trim() ||
    payload?.email?.split('@')[0]?.trim()

  if (!payload?.sub || !payload.email || payload.email_verified !== true || !googleName) {
    response.status(401).json({
      success: false,
      data: null,
      message: 'Google must provide a verified email address and account name.',
    })
    return
  }

  const email = payload.email.trim().toLowerCase()
  let user = await User.findOne({ googleId: payload.sub }).select('+googleId +refreshTokenHash')
  if (user && user.email !== email) {
    response.status(409).json({
      success: false,
      data: null,
      message: 'The Google account email changed. Contact support to update your account.',
    })
    return
  }
  if (!user) {
    user = await User.findOne({ email }).select('+googleId +refreshTokenHash')
  }
  if (user?.googleId && user.googleId !== payload.sub) {
    response.status(409).json({
      success: false,
      data: null,
      message: 'This email is already linked to a different Google account.',
    })
    return
  }
  if (user && !(await isAuthPortalEnabled(user.role))) {
    response.status(403).json({
      success: false,
      data: null,
      message: 'This account role is currently disabled by the Super Admin.',
    })
    return
  }
  if (user && user.status !== 'Active') {
    response
      .status(403)
      .json({ success: false, data: null, message: 'This account is not active.' })
    return
  }

  if (!user) {
    if (intent !== 'register') {
      response.status(403).json({
        success: false,
        data: null,
        code: 'ACCOUNT_NOT_FOUND',
        message: 'No account exists for this Google email. Create an account first.',
      })
      return
    }
    const settings = await SystemSetting.findOne({ key: 'allowRegistrations' }).lean()
    if (settings?.value === false) {
      response.status(403).json({
        success: false,
        data: null,
        message: 'New registrations are currently disabled.',
      })
      return
    }
    const registrationPortal = portal ?? 'Student'
    if (!(await isAuthPortalEnabled(registrationPortal))) {
      response.status(403).json({
        success: false,
        data: null,
        message: `${registrationPortal} accounts are currently disabled by the Super Admin.`,
      })
      return
    }
    if (registrationPortal === 'Educator' || registrationPortal === 'Recruiter') {
      try {
        user = await User.create({
          name: googleName.slice(0, 120),
          email,
          googleId: payload.sub,
          emailVerified: true,
          avatar: payload.picture,
          role: 'Student',
          status: 'Inactive',
        })
      } catch (error) {
        if (isDuplicateKeyError(error)) {
          respondEmailConflict(response)
          return
        }
        throw error
      }
      try {
        await EducatorRequest.create({
          user: user._id,
          accountType: registrationPortal,
          name: user.name,
          email,
          expertise,
          experience,
          demoUrl,
          company,
          website,
          message,
        })
      } catch (error) {
        await User.deleteOne({ _id: user._id })
        throw error
      }
      response.status(202).json({
        success: true,
        data: { requiresApproval: true, role: registrationPortal },
        message: `Your ${registrationPortal.toLowerCase()} application was submitted for review.`,
      })
      return
    }
    try {
      user = await User.create({
        name: googleName.slice(0, 120),
        email,
        googleId: payload.sub,
        emailVerified: true,
        avatar: payload.picture,
        role: 'Student',
        status: 'Active',
        lastLogin: new Date(),
      })
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        user = await User.findOne({ email }).select('+googleId +refreshTokenHash')
      } else {
        throw error
      }
    }
  }
  if (!user) {
    response.status(409).json({
      success: false,
      data: null,
      message: 'This account could not be linked. Please try signing in again.',
    })
    return
  }
  if (user.googleId && user.googleId !== payload.sub) {
    response.status(409).json({
      success: false,
      data: null,
      message: 'This email is already linked to a different Google account.',
    })
    return
  }
  if (user.status !== 'Active') {
    response
      .status(403)
      .json({ success: false, data: null, message: 'This account is not active.' })
    return
  }
  if (!accountMatchesPortal(user.role, portal)) {
    response.status(403).json({
      success: false,
      data: null,
      message: 'This account does not have access to the selected portal.',
    })
    return
  }

  await ensureUserName(user)
  user.googleId = payload.sub
  user.emailVerified = true
  user.lastLogin = new Date()
  if (!user.avatar && payload.picture) user.avatar = payload.picture
  user.emailVerificationTokenHash = undefined
  user.emailVerificationExpires = undefined
  const data = await issueSession(user, request, response)
  response.json({ success: true, data, message: 'You are signed in with Google.' })
}

export async function refresh(request: Request, response: Response) {
  const cookieOptions = getAuthCookieOptions(request.secure)
  const refreshToken = request.cookies?.[refreshCookieName] as string | undefined
  if (!refreshToken) {
    response
      .status(401)
      .json({ success: false, data: null, message: 'A refresh session is required.' })
    return
  }

  let subject: string
  try {
    const decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET)
    if (typeof decoded === 'string' || typeof decoded.sub !== 'string') {
      response.clearCookie(refreshCookieName, cookieOptions.refresh)
      response.clearCookie(accessCookieName, cookieOptions.access)
      response
        .status(401)
        .json({ success: false, data: null, message: 'The refresh session is invalid.' })
      return
    }
    subject = decoded.sub
  } catch {
    response.clearCookie(refreshCookieName, cookieOptions.refresh)
    response.clearCookie(accessCookieName, cookieOptions.access)
    response
      .status(401)
      .json({ success: false, data: null, message: 'The refresh session is invalid or expired.' })
    return
  }

  const user = await User.findById(subject).select('+refreshTokenHash')
  if (
    !user ||
    user.status !== 'Active' ||
    user.emailVerified === false ||
    !refreshTokenMatches(user.refreshTokenHash, refreshToken)
  ) {
    response.clearCookie(refreshCookieName, cookieOptions.refresh)
    response.clearCookie(accessCookieName, cookieOptions.access)
    response
      .status(401)
      .json({ success: false, data: null, message: 'The refresh session is no longer valid.' })
    return
  }

  response.cookie(accessCookieName, createAccessToken(user), cookieOptions.access)
  const data = { user: serializeUser(user) }
  response.json({ success: true, data, message: 'Your session has been refreshed.' })
}

export async function logout(request: Request, response: Response) {
  const cookieOptions = getAuthCookieOptions(request.secure)
  if (request.auth) {
    await User.findByIdAndUpdate(request.auth.userId, { $unset: { refreshTokenHash: 1 } })
  }
  response.clearCookie(refreshCookieName, cookieOptions.refresh)
  response.clearCookie(accessCookieName, cookieOptions.access)
  response.json({ success: true, data: null, message: 'You have been signed out.' })
}

export async function currentUser(request: Request, response: Response) {
  const user = await User.findById(request.auth?.userId)
  if (!user) {
    response
      .status(401)
      .json({ success: false, data: null, message: 'This account no longer exists.' })
    return
  }
  response.json({
    success: true,
    data: { user: serializeUser(user) },
    message: 'Current user loaded.',
  })
}

export async function verifyEmail(request: Request, response: Response) {
  const { email, token, code } = request.body as {
    email: string
    token?: string
    code?: string
  }
  const verificationCredential = code ?? token ?? ''
  const user = await User.findOne({ email }).select(
    '+emailVerificationTokenHash +emailVerificationExpires +emailVerificationAttempts',
  )
  if (
    !user ||
    user.emailVerified ||
    !user.emailVerificationExpires ||
    user.emailVerificationExpires.getTime() < Date.now() ||
    (user.emailVerificationAttempts ?? 0) >= emailVerificationAttemptLimit
  ) {
    response.status(400).json({
      success: false,
      data: null,
      message: 'The verification code is invalid or expired.',
    })
    return
  }
  if (!refreshTokenMatches(user.emailVerificationTokenHash, verificationCredential)) {
    const failedAttempt = await User.findOneAndUpdate(
      {
        _id: user._id,
        emailVerified: { $ne: true },
        emailVerificationExpires: { $gt: new Date() },
        $or: [
          { emailVerificationAttempts: { $exists: false } },
          { emailVerificationAttempts: { $lt: emailVerificationAttemptLimit } },
        ],
      },
      { $inc: { emailVerificationAttempts: 1 } },
      { new: true },
    ).select('+emailVerificationAttempts')
    if ((failedAttempt?.emailVerificationAttempts ?? 0) >= emailVerificationAttemptLimit) {
      await User.updateOne(
        { _id: user._id, emailVerificationAttempts: { $gte: emailVerificationAttemptLimit } },
        {
          $unset: {
            emailVerificationTokenHash: 1,
            emailVerificationExpires: 1,
            emailVerificationSentAt: 1,
          },
        },
      )
    }
    response.status(400).json({
      success: false,
      data: null,
      message: 'The verification code is invalid or expired.',
    })
    return
  }
  const verifiedUser = await User.findOneAndUpdate(
    {
      _id: user._id,
      emailVerified: { $ne: true },
      emailVerificationTokenHash: user.emailVerificationTokenHash,
      emailVerificationExpires: { $gt: new Date() },
      $or: [
        { emailVerificationAttempts: { $exists: false } },
        { emailVerificationAttempts: { $lt: emailVerificationAttemptLimit } },
      ],
    },
    {
      $set: { emailVerified: true },
      $unset: {
        emailVerificationTokenHash: 1,
        emailVerificationExpires: 1,
        emailVerificationSentAt: 1,
        emailVerificationAttempts: 1,
      },
    },
    { new: true },
  )
  if (!verifiedUser) {
    response.status(400).json({
      success: false,
      data: null,
      message: 'The verification code is invalid, expired, or already used.',
    })
    return
  }
  const completion = getProfileCompletion(verifiedUser)
  verifiedUser.profileCompleted = completion.profileCompleted
  verifiedUser.profileCompletionPercentage = completion.profileCompletionPercentage
  await User.updateOne(
    { _id: verifiedUser._id },
    {
      $set: {
        profileCompleted: verifiedUser.profileCompleted,
        profileCompletionPercentage: verifiedUser.profileCompletionPercentage,
      },
    },
  )
  response.json({
    success: true,
    data: { user: serializeUser(verifiedUser) },
    message: 'Your email address has been verified.',
  })
}

export async function sendEmailVerification(request: Request, response: Response) {
  const user = await User.findById(request.auth?.userId).select(
    '+emailVerificationTokenHash +emailVerificationExpires +emailVerificationSentAt',
  )
  if (!user) {
    response
      .status(404)
      .json({ success: false, data: null, message: 'Your account was not found.' })
    return
  }
  if (user.emailVerified !== false) {
    response.json({
      success: true,
      data: { verificationUrl: null },
      message: 'Your email is verified.',
    })
    return
  }
  if (isVerificationResendCoolingDown(user, Date.now())) {
    response.status(429).json({
      success: false,
      data: null,
      message: 'Please wait one minute before requesting another verification code.',
    })
    return
  }
  const verification = await sendVerificationEmail(user)
  response.json({
    success: true,
    data: null,
    message: verification.sent
      ? 'A verification code has been sent to your email.'
      : 'The verification code could not be sent. Please try again later.',
  })
}

export async function resendEmailVerificationByEmail(request: Request, response: Response) {
  const { email } = request.body as { email: string }
  const user = await User.findOne({ email }).select(
    '+emailVerificationTokenHash +emailVerificationExpires +emailVerificationSentAt',
  )
  const now = Date.now()
  const canSend =
    user &&
    user.emailVerified === false &&
    user.status !== 'Banned' &&
    !isVerificationResendCoolingDown(user, now)
  if (canSend) {
    const verification = await sendVerificationEmail(user)
    if (!verification.sent) {
      response.status(503).json({
        success: false,
        data: null,
        message: 'The verification email could not be sent. Please try again later.',
      })
      return
    }
  }
  response.json({
    success: true,
    data: null,
    message: 'If this address has an unverified account, a verification code will be sent when available.',
  })
}
export async function forgotPassword(request: Request, response: Response) {
  const { email } = request.body as { email: string }
  const user = await User.findOne({ email }).select('+passwordResetTokenHash +passwordResetExpires')
  if (user && user.status === 'Active') {
    await ensureUserName(user)
    const token = randomBytes(32).toString('hex')
    user.passwordResetTokenHash = hashToken(token)
    user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000)
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          passwordResetTokenHash: user.passwordResetTokenHash,
          passwordResetExpires: user.passwordResetExpires,
        },
      },
    )

    const resetUrl = new URL('/reset-password', env.FRONTEND_URL)
    resetUrl.searchParams.set('email', user.email)
    resetUrl.searchParams.set('token', token)
    try {
      await sendPasswordResetEmail(user.email, resetUrl.toString())
    } catch (error) {
      const safeError =
        typeof error === 'object' && error !== null
          ? {
              name: 'name' in error ? error.name : undefined,
              code: 'code' in error ? error.code : undefined,
              message: 'message' in error ? error.message : undefined,
              responseCode: 'responseCode' in error ? error.responseCode : undefined,
              command: 'command' in error ? error.command : undefined,
            }
          : { message: String(error) }
      console.error('Password reset email delivery failed:', safeError)
      response.status(503).json({
        success: false,
        data: null,
        message: 'Password reset email could not be sent. Please try again later.',
      })
      return
    }
  }

  response.json({
    success: true,
    data: null,
    message: 'If an active account uses that email, password reset instructions have been sent.',
  })
}

export async function resetPassword(request: Request, response: Response) {
  const { email, token, password } = request.body as {
    email: string
    token: string
    password: string
  }
  const user = await User.findOne({ email }).select(
    '+passwordResetTokenHash +passwordResetExpires +refreshTokenHash',
  )

  if (
    !user ||
    !user.passwordResetExpires ||
    user.passwordResetExpires.getTime() < Date.now() ||
    !refreshTokenMatches(user.passwordResetTokenHash, token)
  ) {
    response
      .status(400)
      .json({ success: false, data: null, message: 'The reset link is invalid or expired.' })
    return
  }

  user.passwordHash = await bcrypt.hash(password, 12)
  user.emailVerified = true
  user.passwordResetTokenHash = undefined
  user.passwordResetExpires = undefined
  user.refreshTokenHash = undefined
  await User.updateOne(
    { _id: user._id },
    {
      $set: { passwordHash: user.passwordHash, emailVerified: true },
      $unset: {
        passwordResetTokenHash: 1,
        passwordResetExpires: 1,
        refreshTokenHash: 1,
      },
    },
  )
  const cookieOptions = getAuthCookieOptions(request.secure)
  response.clearCookie(accessCookieName, cookieOptions.access)
  response.clearCookie(refreshCookieName, cookieOptions.refresh)

  response.json({
    success: true,
    data: null,
    message: 'Your password has been updated. Please sign in.',
  })
}
