import { AppError } from '@/common/errors/app.error.js'

export const badRequest = (message: string) => new AppError(400, 'BAD_REQUEST', message)
export const notFound = (message: string) => new AppError(404, 'NOT_FOUND', message)
export const conflict = (message: string) => new AppError(409, 'CONFLICT', message)
export const internalError = (message = 'Internal server error') =>
  new AppError(500, 'INTERNAL_SERVER_ERROR', message, false)
