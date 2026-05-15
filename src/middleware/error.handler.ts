import type { ErrorRequestHandler } from 'express'
import { ZodError } from 'zod'

import { AppError } from '@/common/errors/app.error.js'

export const errorHandler: ErrorRequestHandler = (error, request, response, _next) => {
  if (error instanceof ZodError) {
    response.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'Invalid request payload',
      issues: error.issues,
      requestId: request.id,
    })
    return
  }

  if (error instanceof AppError) {
    response.status(error.statusCode).json({
      code: error.code,
      message: error.expose ? error.message : 'Internal server error',
      requestId: request.id,
    })
    return
  }

  console.error({ requestId: request.id, error })

  response.status(500).json({
    code: 'INTERNAL_SERVER_ERROR',
    message: 'Internal server error',
    requestId: request.id,
  })
}
