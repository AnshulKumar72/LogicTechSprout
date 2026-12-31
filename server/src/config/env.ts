import 'dotenv/config'
import { z } from 'zod'

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  SERVER_PORT: z.coerce
    .number()
    .int()
    .positive()
    .default(Number(process.env.PORT) || 4000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  COOKIE_SAME_SITE: z
    .enum(['lax', 'strict', 'none'])
    .default(process.env.NODE_ENV === 'production' ? 'none' : 'lax'),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/techsprout'),
  GOOGLE_CLIENT_ID: z.string().trim().optional(),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32)
    .default('techsprout-local-access-secret-change-before-deploy'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32)
    .default('techsprout-local-refresh-secret-change-before-deploy'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  RESEND_API_KEY: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined)),
  MAIL_FROM: z.string().default('TechSprout <hello@techsprout.in>'),
})

export const env = environmentSchema.parse(process.env)

if (
  env.NODE_ENV === 'production' &&
  [env.JWT_ACCESS_SECRET, env.JWT_REFRESH_SECRET].some(
    (secret) => secret.startsWith('techsprout-local-') || secret.startsWith('replace-this-'),
  )
) {
  throw new Error(
    'Production deployments must set unique JWT_ACCESS_SECRET and JWT_REFRESH_SECRET values.',
  )
}

const hasSmtpConfiguration = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD)
if (env.NODE_ENV === 'production' && !env.RESEND_API_KEY && !hasSmtpConfiguration) {
  throw new Error(
    'Production deployments must configure RESEND_API_KEY or SMTP_HOST, SMTP_USER, and SMTP_PASSWORD.',
  )
}
