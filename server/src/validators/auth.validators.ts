import { z } from 'zod'

export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((email) => email.toLowerCase()),
    password: z.string().min(8).max(72),
    role: z.enum(['Student', 'Educator', 'Recruiter']).default('Student'),
    expertise: z.string().trim().min(2).max(160).optional(),
    experience: z.string().trim().max(500).optional(),
    demoUrl: z.string().url().max(2048).optional().or(z.literal('')),
    resumeUrl: z.string().url().max(2048).optional().or(z.literal('')),
    company: z.string().trim().min(2).max(160).optional(),
    website: z.string().url().max(2048).optional().or(z.literal('')),
    message: z.string().trim().max(5000).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.role === 'Educator' && !value.expertise) {
      context.addIssue({
        code: 'custom',
        message: 'Enter your teaching expertise.',
        path: ['expertise'],
      })
    }
    if (value.role === 'Recruiter' && !value.company) {
      context.addIssue({
        code: 'custom',
        message: 'Enter your company name.',
        path: ['company'],
      })
    }
    if (value.role !== 'Student' && (value.message?.length ?? 0) < 10) {
      context.addIssue({
        code: 'custom',
        message: 'Add a short message of at least 10 characters.',
        path: ['message'],
      })
    }
  })

export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((email) => email.toLowerCase()),
    password: z.string().min(1).max(72),
    rememberMe: z.boolean().default(false),
    portal: z.enum(['Student', 'Educator', 'Recruiter']).optional(),
  })
  .strict()

export const googleLoginSchema = z
  .object({
    credential: z.string().min(100).max(10000),
    intent: z.enum(['login', 'register']).default('login'),
    portal: z.enum(['Student', 'Educator', 'Recruiter']).optional(),
    expertise: z.string().trim().min(2).max(160).optional(),
    experience: z.string().trim().max(500).optional(),
    demoUrl: z.string().url().max(2048).optional().or(z.literal('')),
    company: z.string().trim().min(2).max(160).optional(),
    website: z.string().url().max(2048).optional().or(z.literal('')),
    message: z.string().trim().max(5000).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.intent !== 'register') return
    if (value.portal === 'Educator' && !value.expertise) {
      context.addIssue({
        code: 'custom',
        message: 'Enter your teaching expertise.',
        path: ['expertise'],
      })
    }
    if (value.portal === 'Recruiter' && !value.company) {
      context.addIssue({
        code: 'custom',
        message: 'Enter your company name.',
        path: ['company'],
      })
    }
    if (value.portal && value.portal !== 'Student' && (value.message?.length ?? 0) < 10) {
      context.addIssue({
        code: 'custom',
        message: 'Add a short message of at least 10 characters.',
        path: ['message'],
      })
    }
  })

export const verifyEmailSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((email) => email.toLowerCase()),
    token: z.string().length(64).optional(),
    code: z.string().regex(/^\d{6}$/).optional(),
  })
  .strict()
  .refine((value) => Boolean(value.token) !== Boolean(value.code), {
    message: 'Provide one valid verification code.',
  })

export const resendEmailVerificationSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((email) => email.toLowerCase()),
  })
  .strict()

export const forgotPasswordSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((email) => email.toLowerCase()),
  })
  .strict()

export const resetPasswordSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((email) => email.toLowerCase()),
    token: z.string().min(32).max(256),
    password: z.string().min(8).max(72),
  })
  .strict()
