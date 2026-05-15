import { Router } from 'express'

import {
  cancelReservationAPI,
  confirmReservationAPI,
  getEventByIdAPI,
  getEventDebugAPI,
  getReservationByIdAPI,
  listEventsAPI,
  reserveTicketsAPI,
} from '@/modules/ticket/ticket.api.js'
import {
  eventParamsSchema,
  reservationParamsSchema,
  reserveTicketsSchema,
} from '@/modules/ticket/ticket.schema.js'
import { validatePayload } from '@/middleware/validate-payload.middleware.js'

const ticketRoutes = Router()

ticketRoutes.get('/events', listEventsAPI)
ticketRoutes.get('/events/:eventId', validatePayload(eventParamsSchema, 'params'), getEventByIdAPI)
ticketRoutes.post(
  '/events/:eventId/reserve',
  validatePayload(eventParamsSchema, 'params'),
  validatePayload(reserveTicketsSchema, 'body'),
  reserveTicketsAPI
)

ticketRoutes.get(
  '/reservations/:reservationId',
  validatePayload(reservationParamsSchema, 'params'),
  getReservationByIdAPI
)
ticketRoutes.post(
  '/reservations/:reservationId/confirm',
  validatePayload(reservationParamsSchema, 'params'),
  confirmReservationAPI
)
ticketRoutes.delete(
  '/reservations/:reservationId/cancel',
  validatePayload(reservationParamsSchema, 'params'),
  cancelReservationAPI
)

ticketRoutes.get(
  '/debug/redis/event/:eventId',
  validatePayload(eventParamsSchema, 'params'),
  getEventDebugAPI
)

export default ticketRoutes
