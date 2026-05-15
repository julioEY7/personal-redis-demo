import type { NextFunction, Request, Response } from 'express'
import type { ZodSchema } from 'zod'

export const validatePayload =
  (schema: ZodSchema, source: 'body' | 'params' | 'query') =>
  (request: Request, _response: Response, next: NextFunction) => {
    schema.parse(request[source])
    next()
  }
