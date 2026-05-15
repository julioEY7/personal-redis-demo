import { createClient } from 'redis'

import { env } from '@/config/env.js'

export const redis = createClient({
  url: env.REDIS_URL,
  socket: {
    reconnectStrategy: false,
  },
})

redis.on('error', error => {
  console.error({ message: 'Redis client error', error })
})

export const connectRedis = async () => {
  if (!redis.isOpen) {
    await redis.connect()
  }
}

export const disconnectRedis = async () => {
  if (redis.isOpen) {
    await redis.quit()
  }
}
