import { randomUUID } from 'node:crypto'

import type { NextFunction, Request, Response } from 'express'

export const requestId = (request: Request, response: Response, next: NextFunction) => {
  const id = randomUUID()
  request.id = id
  response.setHeader('x-request-id', id)
  next()
}
