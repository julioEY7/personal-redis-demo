import {randomUUID} from 'node:crypto'

import {badRequest, conflict, notFound} from '@/common/errors/http.errors.js'
import {env} from '@/config/env.js'
import {redis} from '@/services/redis.service.js'
import {
  TICKET_EVENT_NOT_FOUND,
  TICKET_INVALID_QUANTITY,
  TICKET_RESERVATION_EXPIRED,
  TICKET_RESERVATION_NOT_ACTIVE,
  TICKET_RESERVATION_NOT_FOUND,
} from '@/modules/ticket/ticket.errors.js'
import {
  eventDetailsKey,
  eventReservationsKey,
  eventStockKey,
  reservationKey,
  reservationTtlKey,
} from '@/modules/ticket/ticket.keys.js'
import {TicketEventModel} from '@/modules/ticket/ticket.model.js'
import type {Reservation, TicketEvent} from '@/modules/ticket/ticket.types.js'

type RedisReservation = Record<keyof Reservation, string>

const memoryStocks = new Map<string, number>()
const memoryReservations = new Map<string, Reservation>()
const eventCacheSeconds = 60

const wait = (milliseconds: number) =>
  new Promise(resolve => {
    setTimeout(resolve, milliseconds)
  })

const toTicketEvent = (event: { slug: string; name: string; totalTickets: number }): TicketEvent => ({
  id: event.slug,
  name: event.name,
  totalTickets: event.totalTickets,
})

const getEventFromMongo = async (eventId: string) => {
  if (env.MONGO_LOOKUP_DELAY_MS > 0) {
    await wait(env.MONGO_LOOKUP_DELAY_MS)
  }

  const event = await TicketEventModel.findOne({ slug: eventId }).select('slug name totalTickets -_id').lean().exec()
  if (!event) return null

  return toTicketEvent(event)
}

const getEventWithSource = async (eventId: string) => {
  const startedAt = Date.now()

  if (!env.USE_REDIS) {
    const event = await getEventFromMongo(eventId)

    return {
      event,
      source: 'mongo' as const,
      lookupMs: Date.now() - startedAt,
    }
  }

  const cachedEvent = await redis.get(eventDetailsKey(eventId))

  if (cachedEvent) {
    return {
      event: JSON.parse(cachedEvent) as TicketEvent,
      source: 'redis-cache' as const,
      lookupMs: Date.now() - startedAt,
    }
  }

  const event = await getEventFromMongo(eventId)

  if (event) {
    await redis.set(eventDetailsKey(event.id), JSON.stringify(event), {
      EX: eventCacheSeconds,
    })
  }

  return {
    event,
    source: 'mongo' as const,
    lookupMs: Date.now() - startedAt,
  }
}

const parseReservation = (payload: RedisReservation): Reservation => ({
  id: payload.id,
  eventId: payload.eventId,
  userId: payload.userId,
  quantity: Number(payload.quantity),
  status: payload.status as Reservation['status'],
  createdAt: payload.createdAt,
  expiresAt: payload.expiresAt,
})

const getStoredReservation = async (reservationId: string) => {
  const payload = (await redis.hGetAll(reservationKey(reservationId))) as RedisReservation
  if (!payload.id) return null
  return parseReservation(payload)
}

const ensureStock = async (event: TicketEvent) => {
  if (!env.USE_REDIS) {
    const existingStock = memoryStocks.get(event.id)
    if (existingStock !== undefined) return existingStock

    memoryStocks.set(event.id, event.totalTickets)
    return event.totalTickets
  }

  const key = eventStockKey(event.id)
  const existingStock = await redis.get(key)
  if (existingStock !== null) return Number(existingStock)

  await redis.set(key, event.totalTickets)
  return event.totalTickets
}

const cleanupExpiredReservations = async (eventId: string) => {
  if (!env.USE_REDIS) {
    const now = Date.now()

    for (const reservation of memoryReservations.values()) {
      if (
        reservation.eventId === eventId &&
        reservation.status === 'active' &&
        new Date(reservation.expiresAt).getTime() <= now
      ) {
        reservation.status = 'expired'
        memoryStocks.set(eventId, (memoryStocks.get(eventId) ?? 0) + reservation.quantity)
      }
    }

    return
  }

  const now = Date.now()
  const expiredIds = await redis.zRangeByScore(eventReservationsKey(eventId), 0, now)

  for (const reservationId of expiredIds) {
    const reservation = await getStoredReservation(reservationId)

    if (reservation?.status === 'active') {
      await redis
        .multi()
        .hSet(reservationKey(reservation.id), 'status', 'expired')
        .incrBy(eventStockKey(eventId), reservation.quantity)
        .zRem(eventReservationsKey(eventId), reservation.id)
        .del(reservationTtlKey(reservation.id))
        .exec()
    } else {
      await redis.zRem(eventReservationsKey(eventId), reservationId)
    }
  }
}

export const listEventsHandler = async () => {
  const storedEvents = await TicketEventModel.find().select('slug name totalTickets -_id').sort({ slug: 1 }).lean().exec()
  return await Promise.all(
    storedEvents.map(async storedEvent => {
      const event = toTicketEvent(storedEvent)
      await cleanupExpiredReservations(event.id)
      const remainingTickets = await ensureStock(event)

      return {
        ...event,
        remainingTickets,
      }
    })
  )
}

export const getEventByIdHandler = async (eventId: string) => {
  const { event, source, lookupMs } = await getEventWithSource(eventId)
  if (!event) throw notFound(TICKET_EVENT_NOT_FOUND)

  await cleanupExpiredReservations(event.id)
  const remainingTickets = await ensureStock(event)

  return {
    ...event,
    remainingTickets,
    detailsSource: source,
    detailsLookupMs: lookupMs,
  }
}

export const reserveTicketsHandler = async (eventId: string, userId: string, quantity: number) => {
  const { event } = await getEventWithSource(eventId)
  if (!event) throw notFound(TICKET_EVENT_NOT_FOUND)

  await cleanupExpiredReservations(event.id)
  await ensureStock(event)

  if (!env.USE_REDIS) {
    const stock = memoryStocks.get(event.id) ?? 0

    if (stock < quantity) {
      throw conflict(TICKET_INVALID_QUANTITY)
    }

    const now = new Date()
    const expiresAt = new Date(now.getTime() + env.RESERVATION_HOLD_SECONDS * 1000)
    const reservation: Reservation = {
      id: randomUUID(),
      eventId: event.id,
      userId,
      quantity,
      status: 'active',
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
    }

    memoryStocks.set(event.id, stock - quantity)
    memoryReservations.set(reservation.id, reservation)

    return reservation
  }

  const stockKey = eventStockKey(event.id)

  return redis.executeIsolated(async isolatedRedis => {
    while (true) {
      await isolatedRedis.watch(stockKey)
      const stock = Number(await isolatedRedis.get(stockKey))

      if (stock < quantity) {
        await isolatedRedis.unwatch()
        throw conflict(TICKET_INVALID_QUANTITY)
      }

      const reservationId = randomUUID()
      const now = new Date()
      const expiresAt = new Date(now.getTime() + env.RESERVATION_HOLD_SECONDS * 1000)
      const reservation: Reservation = {
        id: reservationId,
        eventId: event.id,
        userId,
        quantity,
        status: 'active',
        createdAt: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
      }

      const result = await isolatedRedis
        .multi()
        .decrBy(stockKey, quantity)
        .hSet(reservationKey(reservationId), {
          ...reservation,
          quantity: String(reservation.quantity),
        })
        .set(reservationTtlKey(reservationId), 'active', { EX: env.RESERVATION_HOLD_SECONDS })
        .zAdd(eventReservationsKey(event.id), {
          score: expiresAt.getTime(),
          value: reservationId,
        })
        .exec()

      if (result !== null) {
        return reservation
      }
    }
  })
}

export const getReservationByIdHandler = async (reservationId: string) => {
  if (!env.USE_REDIS) {
    const reservation = memoryReservations.get(reservationId)
    if (!reservation) throw notFound(TICKET_RESERVATION_NOT_FOUND)

    await cleanupExpiredReservations(reservation.eventId)

    return {
      ...reservation,
      ttlSeconds:
        reservation.status === 'active'
          ? Math.max(0, Math.ceil((new Date(reservation.expiresAt).getTime() - Date.now()) / 1000))
          : -1,
    }
  }

  const reservation = await getStoredReservation(reservationId)
  if (!reservation) throw notFound(TICKET_RESERVATION_NOT_FOUND)

  await cleanupExpiredReservations(reservation.eventId)

  const updatedReservation = await getStoredReservation(reservationId)
  if (!updatedReservation) throw notFound(TICKET_RESERVATION_NOT_FOUND)

  return {
    ...updatedReservation,
    ttlSeconds: await redis.ttl(reservationTtlKey(reservationId)),
  }
}

export const confirmReservationHandler = async (reservationId: string) => {
  if (!env.USE_REDIS) {
    const reservation = memoryReservations.get(reservationId)
    if (!reservation) throw notFound(TICKET_RESERVATION_NOT_FOUND)

    await cleanupExpiredReservations(reservation.eventId)

    if (reservation.status === 'expired') throw badRequest(TICKET_RESERVATION_EXPIRED)
    if (reservation.status !== 'active') throw badRequest(TICKET_RESERVATION_NOT_ACTIVE)

    reservation.status = 'confirmed'
    return reservation
  }

  const reservation = await getStoredReservation(reservationId)
  if (!reservation) throw notFound(TICKET_RESERVATION_NOT_FOUND)

  await cleanupExpiredReservations(reservation.eventId)

  const currentReservation = await getStoredReservation(reservationId)
  if (!currentReservation) throw notFound(TICKET_RESERVATION_NOT_FOUND)
  if (currentReservation.status === 'expired') throw badRequest(TICKET_RESERVATION_EXPIRED)
  if (currentReservation.status !== 'active') throw badRequest(TICKET_RESERVATION_NOT_ACTIVE)

  await redis
    .multi()
    .hSet(reservationKey(reservationId), 'status', 'confirmed')
    .zRem(eventReservationsKey(currentReservation.eventId), reservationId)
    .del(reservationTtlKey(reservationId))
    .exec()

  return {
    ...currentReservation,
    status: 'confirmed' as const,
  }
}

export const cancelReservationHandler = async (reservationId: string) => {
  if (!env.USE_REDIS) {
    const reservation = memoryReservations.get(reservationId)
    if (!reservation) throw notFound(TICKET_RESERVATION_NOT_FOUND)

    await cleanupExpiredReservations(reservation.eventId)

    if (reservation.status !== 'active') throw badRequest(TICKET_RESERVATION_NOT_ACTIVE)

    reservation.status = 'cancelled'
    memoryStocks.set(reservation.eventId, (memoryStocks.get(reservation.eventId) ?? 0) + reservation.quantity)

    return reservation
  }

  const reservation = await getStoredReservation(reservationId)
  if (!reservation) throw notFound(TICKET_RESERVATION_NOT_FOUND)

  await cleanupExpiredReservations(reservation.eventId)

  const currentReservation = await getStoredReservation(reservationId)
  if (!currentReservation) throw notFound(TICKET_RESERVATION_NOT_FOUND)
  if (currentReservation.status !== 'active') throw badRequest(TICKET_RESERVATION_NOT_ACTIVE)

  await redis
    .multi()
    .hSet(reservationKey(reservationId), 'status', 'cancelled')
    .incrBy(eventStockKey(currentReservation.eventId), currentReservation.quantity)
    .zRem(eventReservationsKey(currentReservation.eventId), reservationId)
    .del(reservationTtlKey(reservationId))
    .exec()

  return {
    ...currentReservation,
    status: 'cancelled' as const,
  }
}

export const getEventDebugHandler = async (eventId: string) => {
  const { event, source, lookupMs } = await getEventWithSource(eventId)
  if (!event) throw notFound(TICKET_EVENT_NOT_FOUND)

  await cleanupExpiredReservations(event.id)
  const remainingTickets = await ensureStock(event)

  if (!env.USE_REDIS) {
    const activeReservations = Array.from(memoryReservations.values())
      .filter(reservation => reservation.eventId === event.id && reservation.status === 'active')
      .map(reservation => ({
        ...reservation,
        ttlSeconds: Math.max(
          0,
          Math.ceil((new Date(reservation.expiresAt).getTime() - Date.now()) / 1000)
        ),
      }))

    return {
      mode: 'memory',
      note: 'State is local to this Node.js process and is lost on restart.',
      detailsSource: source,
      detailsLookupMs: lookupMs,
      remainingTickets,
      activeReservations,
    }
  }

  const reservationIds = await redis.zRange(eventReservationsKey(event.id), 0, -1)
  const reservations = await Promise.all(
    reservationIds.map(async reservationId => ({
      ...(await getReservationByIdHandler(reservationId)),
      redisKeys: {
        reservation: reservationKey(reservationId),
        ttl: reservationTtlKey(reservationId),
      },
    }))
  )

  return {
    mode: 'redis',
    detailsSource: source,
    detailsLookupMs: lookupMs,
    redisKeys: {
      details: eventDetailsKey(event.id),
      stock: eventStockKey(event.id),
      reservations: eventReservationsKey(event.id),
    },
    remainingTickets,
    activeReservations: reservations,
  }
}
