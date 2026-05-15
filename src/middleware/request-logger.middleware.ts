import type { NextFunction, Request, Response } from 'express'

import { env } from '@/config/env.js'

export const requestLogger = (request: Request, response: Response, next: NextFunction) => {
  if (!env.APP_DEBUG) {
    next()
    return
  }

  const startedAt = Date.now()

  response.on('finish', () => {
    console.info({
      requestId: request.id,
      method: request.method,
      path: request.path,
      statusCode: response.statusCode,
      durationMs: Date.now() - startedAt,
    })
  })

  next()
}
