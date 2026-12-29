import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { ipKeyGenerator, rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import mongoose from 'mongoose'
import swaggerUi from 'swagger-ui-express'
import { connectDatabase } from './config/database.js'
import { env } from './config/env.js'
import { frontendDistDirectory, serveFrontend } from './config/frontend-static.js'
import { openApiSpec } from './config/openapi.js'
import { uploadDirectory } from './config/upload-directory.js'
import { errorHandler } from './middleware/error-handler.js'
import { maintenanceMode } from './middleware/maintenance-mode.js'
import { sanitizeRequest } from './middleware/sanitize-request.js'
import assessmentRouter from './routes/assessment.routes.js'
import adminRouter from './routes/admin.routes.js'
import authRouter from './routes/auth.routes.js'
import educatorRouter from './routes/educator.routes.js'
import publicRouter from './routes/public.routes.js'
import profileRouter from './routes/profile.routes.js'
import rolesRouter from './routes/roles.routes.js'
import studentRouter from './routes/student.routes.js'
import uploadRouter from './routes/upload.routes.js'
import certificateRouter from './routes/certificate.routes.js'
import offerLetterRouter from './routes/offer-letter.routes.js'
import internshipTaskRouter from './routes/internship-task.routes.js'
import internshipSubmissionRouter from './routes/internship-submission.routes.js'
import internshipEvaluationRouter from './routes/internship-evaluation.routes.js'
import notificationDeliveryRouter from './routes/notification-delivery.routes.js'
import 'dotenv/config'

const app = express()
app.set('trust proxy', 1)
app.use((request, response, next) => {
  const headerRequestId = request.header('x-request-id')
  const requestId =
    headerRequestId && headerRequestId.length <= 64 ? headerRequestId : randomUUID()
  request.requestId = requestId
  response.setHeader('x-request-id', requestId)
  next()
})
app.use((request, response, next) => {
  const startedAt = Date.now()
  response.on('finish', () => {
    if (request.originalUrl.startsWith('/api/v1')) {
      console.info('API request completed', {
        requestId: request.requestId,
        method: request.method,
        path: request.originalUrl.split('?')[0],
        contentType: request.header('content-type') ?? 'none',
        status: response.statusCode,
        durationMs: Date.now() - startedAt,
      })
    }
  })
  next()
})
const allowedOrigins = [
  ...env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()),
  'https://logictechsprout.pages.dev',
].filter(Boolean)

app.disable('x-powered-by')
app.use(helmet())
app.use(
  cors({
    credentials: true,
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true)
        return
      }
      callback(null, false)
    },
  }),
)
app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())
app.use(sanitizeRequest)

app.get('/api/health', (_request, response) => {
  response.json({
    success: true,
    data: { status: 'ok', database: mongoose.connection.readyState === 1 },
    message: 'TechSprout API is running.',
  })
})

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec))
app.use(
  '/api/v1',
  rateLimit({
    windowMs: 60 * 1000,
    limit: 180,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (request) => ipKeyGenerator(request.ip ?? 'unknown'),
    handler: (_request, response) => {
      response
        .status(429)
        .json({ success: false, data: null, message: 'Too many requests. Try again shortly.' })
    },
  }),
)
app.use('/api/v1', maintenanceMode)
app.use(
  '/uploads',
  (request, response, next) => {
    const isPublicImage = /\.(?:jpe?g|png|webp)$/i.test(request.path)
    const isPublicCertificate =
      /^\/?(?:uploads\/)?certificates\/[a-zA-Z0-9._-]+\.pdf$/i.test(request.path)
    if (!isPublicImage && !isPublicCertificate) {
      response.sendStatus(404)
      return
    }
    next()
  },
)
app.use(
  '/uploads',
  express.static(uploadDirectory, {
    setHeaders: (response, filePath) => {
      if (/\.(?:jpe?g|png|webp)$/i.test(filePath)) {
        response.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
        response.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
      }
    },
  }),
)
app.use('/api/v1/auth', authRouter)
app.use('/api/v1', adminRouter)
app.use('/api/v1/roles', rolesRouter)
app.use('/api/v1/student', studentRouter)
app.use('/api/v1/profile', profileRouter)
app.use('/api/v1', educatorRouter)
app.use('/api/v1', assessmentRouter)
app.use('/api/v1', publicRouter)
app.use('/api/v1', uploadRouter)
app.use('/api/v1', certificateRouter)
app.use('/api/v1', offerLetterRouter)
app.use('/api/v1', internshipTaskRouter)
app.use('/api/v1', internshipSubmissionRouter)
app.use('/api/v1', internshipEvaluationRouter)
app.use('/api/v1', notificationDeliveryRouter)
app.use('/api/v1', (_request, response) => {
  response.status(404).json({ success: false, data: null, message: 'API route not found.' })
})
if (env.NODE_ENV === 'production') {
  serveFrontend(app, frontendDistDirectory)
}
app.use(errorHandler)

async function startServer() {
  if (
    env.NODE_ENV === 'production' &&
    !fs.existsSync(path.join(frontendDistDirectory, 'index.html'))
  ) {
    throw new Error('Production frontend build not found. Run npm run build before starting.')
  }

  await connectDatabase()
  app.listen(env.SERVER_PORT, '0.0.0.0', () => {
    console.info(`TechSprout API listening on 0.0.0.0:${env.SERVER_PORT}`)
  })
}

void startServer().catch((error: unknown) => {
  console.error('TechSprout API failed to start:', error)
  process.exitCode = 1
})
