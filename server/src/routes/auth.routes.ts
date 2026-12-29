import { Router } from 'express'
import { ipKeyGenerator, rateLimit } from 'express-rate-limit'
import {
  currentUser,
  forgotPassword,
  googleLogin,
  login,
  logout,
  refresh,
  register,
  resendEmailVerificationByEmail,
  resetPassword,
  sendEmailVerification,
  verifyEmail,
} from '../controllers/auth.controller.js'
import { authenticate } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/async-handler.js'
import { validateBody } from '../middleware/validate.js'
import {
  forgotPasswordSchema,
  googleLoginSchema,
  loginSchema,
  registerSchema,
  resendEmailVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '../validators/auth.validators.js'

const router = Router()
const createAuthRateLimit = (message: string) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (request) => ipKeyGenerator(request.ip ?? 'unknown'),
    handler: (_request, response) => {
      response.status(429).json({ success: false, data: null, message })
    },
  })

const loginRateLimit = createAuthRateLimit(
  'Too many login attempts. Please wait 15 minutes before trying again.',
)
const registrationRateLimit = createAuthRateLimit(
  'Too many registration attempts. Please try again in 15 minutes.',
)
const googleRateLimit = createAuthRateLimit(
  'Too many Google sign-in attempts. Please try again in 15 minutes.',
)
const verificationRateLimit = createAuthRateLimit(
  'Too many email verification attempts. Please try again in 15 minutes.',
)
const recoveryRateLimit = createAuthRateLimit(
  'Too many password recovery attempts. Please try again in 15 minutes.',
)
const resetRateLimit = createAuthRateLimit(
  'Too many password reset attempts. Please try again in 15 minutes.',
)

router.post(
  '/register',
  registrationRateLimit,
  validateBody(registerSchema),
  asyncHandler(register),
)
router.post('/login', loginRateLimit, validateBody(loginSchema), asyncHandler(login))
router.post('/google', googleRateLimit, validateBody(googleLoginSchema), asyncHandler(googleLogin))
router.post(
  '/verify-email',
  verificationRateLimit,
  validateBody(verifyEmailSchema),
  asyncHandler(verifyEmail),
)
router.post(
  '/resend-email-verification',
  verificationRateLimit,
  validateBody(resendEmailVerificationSchema),
  asyncHandler(resendEmailVerificationByEmail),
)
router.post(
  '/email-verification',
  authenticate,
  verificationRateLimit,
  asyncHandler(sendEmailVerification),
)
router.post('/refresh', asyncHandler(refresh))
router.post('/logout', authenticate, asyncHandler(logout))
router.post(
  '/forgot-password',
  recoveryRateLimit,
  validateBody(forgotPasswordSchema),
  asyncHandler(forgotPassword),
)
router.post(
  '/reset-password',
  resetRateLimit,
  validateBody(resetPasswordSchema),
  asyncHandler(resetPassword),
)
router.get('/me', authenticate, asyncHandler(currentUser))

export default router
