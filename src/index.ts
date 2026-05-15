import cors from 'cors'
import express from 'express'
import helmet from 'helmet'

import { env } from '@/config/env.js'
import { errorHandler } from '@/middleware/error.handler.js'
import { requestId } from '@/middleware/request-id.middleware.js'
import { requestLogger } from '@/middleware/request-logger.middleware.js'
import { seedTicketEvents } from '@/modules/ticket/ticket.seed.js'
import router from '@/router.js'
import { connectMongo, disconnectMongo } from '@/services/mongo.service.js'
import { connectRedis, disconnectRedis } from '@/services/redis.service.js'

const app = express()

app.use(express.json())
app.use(helmet())
app.use(cors())
app.use(express.urlencoded({ extended: true }))
app.use(requestId)
app.use(requestLogger)
app.use(router)
app.use(errorHandler)

const shutdown = async () => {
  await disconnectRedis()
  await disconnectMongo()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

try {
  await connectMongo()
  await seedTicketEvents()

  if (env.USE_REDIS) {
    await connectRedis()
  }

  app.listen(env.APP_PORT, env.APP_HOST, () => {
    console.info(`API listening on http://${env.APP_HOST}:${env.APP_PORT}`)
    console.info(`Ticket state mode: ${env.USE_REDIS ? 'redis' : 'memory'}`)
  })
} catch (error) {
  console.error({
    message: 'Could not start API. Check that MongoDB is reachable and, when USE_REDIS=true, Redis is reachable.',
    mongoUrl: env.APP_DB_URL,
    redisUrl: env.REDIS_URL,
    error,
  })

  process.exit(1)
}
