import type { RequestHandler } from 'express'
import mongoSanitize from 'express-mongo-sanitize'

export const sanitizeRequest: RequestHandler = (request, _response, next) => {
  if (request.body && typeof request.body === 'object') {
    mongoSanitize.sanitize(request.body)
  }
  if (request.params) {
    mongoSanitize.sanitize(request.params)
  }
  if (request.headers) {
    mongoSanitize.sanitize(request.headers)
  }

  const sanitizedQuery = mongoSanitize.sanitize({ ...request.query })
  Object.defineProperty(request, 'query', {
    configurable: true,
    enumerable: true,
    value: sanitizedQuery,
  })
  next()
}
