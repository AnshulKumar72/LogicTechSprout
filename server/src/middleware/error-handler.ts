import mongoose from 'mongoose'
import type { ErrorRequestHandler } from 'express'
import { ZodError } from 'zod'

export const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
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

  console.error('Unhandled API error:', error)
  response
    .status(500)
    .json({ success: false, data: null, message: 'An unexpected server error occurred.' })
}
