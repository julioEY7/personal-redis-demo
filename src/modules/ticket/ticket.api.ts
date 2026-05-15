import type { Request, Response } from 'express'

import {
  cancelReservationHandler,
  confirmReservationHandler,
  getEventByIdHandler,
  getEventDebugHandler,
  getReservationByIdHandler,
  listEventsHandler,
  reserveTicketsHandler,
} from '@/modules/ticket/ticket.handler.js'

export const listEventsAPI = async (_request: Request, response: Response) => {
  const events = await listEventsHandler()
  response.status(200).json(events)
}

export const getEventByIdAPI = async (request: Request, response: Response) => {
  const event = await getEventByIdHandler(request.params.eventId as string)
  response.status(200).json(event)
}

export const reserveTicketsAPI = async (request: Request, response: Response) => {
  const reservation = await reserveTicketsHandler(
    request.params.eventId as string,
    request.body.userId as string,
    request.body.quantity as number
  )

  response.status(201).json(reservation)
}

export const getReservationByIdAPI = async (request: Request, response: Response) => {
  const reservation = await getReservationByIdHandler(request.params.reservationId as string)
  response.status(200).json(reservation)
}

export const confirmReservationAPI = async (request: Request, response: Response) => {
  const reservation = await confirmReservationHandler(request.params.reservationId as string)
  response.status(200).json(reservation)
}

export const cancelReservationAPI = async (request: Request, response: Response) => {
  const reservation = await cancelReservationHandler(request.params.reservationId as string)
  response.status(200).json(reservation)
}

export const getEventDebugAPI = async (request: Request, response: Response) => {
  const debug = await getEventDebugHandler(request.params.eventId as string)
  response.status(200).json(debug)
}
