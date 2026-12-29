import mongoose from 'mongoose'
import type { ErrorRequestHandler } from 'express'
import { ZodError } from 'zod'

export const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  const request = _request
  const isJsonParseError =
    error instanceof SyntaxError &&
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    error.type === 'entity.parse.failed'
  if (isJsonParseError) {
    console.error('JSON parse failed', {
      requestId: request.requestId,
      method: request.method,
      path: request.originalUrl.split('?')[0],
      contentType: request.header('content-type') ?? 'none',
      status: 400,
    })
    response.status(400).json({
      success: false,
      data: null,
      message: 'The request body must be valid JSON.',
    })
    return
  }
  if (error instanceof ZodError) {
    response.status(400).json({
      success: false,
      data: null,
      message: 'The request could not be validated.',
      errors: error.flatten(),
    })
    return
  }

  if (
    error instanceof mongoose.Error.ValidationError ||
    error instanceof mongoose.Error.CastError
  ) {
    response.status(400).json({ success: false, data: null, message: error.message })
    return
  }

  if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
    response
      .status(409)
      .json({ success: false, data: null, message: 'A record with that value already exists.' })
    return
  }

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
  console.error('Unhandled API error:', {
    requestId: request.requestId,
    method: request.method,
    path: request.originalUrl.split('?')[0],
    ...safeError,
  })
  response
    .status(500)
    .json({ success: false, data: null, message: 'An unexpected server error occurred.' })
}
