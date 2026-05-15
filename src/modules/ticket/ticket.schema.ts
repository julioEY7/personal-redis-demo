import { z } from 'zod'

export const eventParamsSchema = z
  .object({
    eventId: z.string().trim().min(1, 'El eventId es requerido'),
  })
  .strict()

export const reservationParamsSchema = z
  .object({
    reservationId: z.string().trim().min(1, 'El reservationId es requerido'),
  })
  .strict()

export const reserveTicketsSchema = z
  .object({
    userId: z.string().trim().min(1, 'El userId es requerido'),
    quantity: z.number().int().min(1, 'La cantidad minima es 1').max(5, 'La cantidad maxima es 5'),
  })
  .strict()
