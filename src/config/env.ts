import 'dotenv/config'

import { z } from 'zod'

const booleanEnv = z
  .enum(['true', 'false'])
  .transform(value => value === 'true')

const envSchema = z.object({
  APP_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_HOST: z.string().trim().min(1).default('0.0.0.0'),
  APP_DEBUG: booleanEnv.default('false'),
  USE_REDIS: booleanEnv.default('true'),
  REDIS_URL: z.string().url().default('redis://localhost:6379'),
  APP_DB_URL: z.string().url().default('mongodb://localhost:27017/personal-redis-demo'),
  MONGO_LOOKUP_DELAY_MS: z.coerce.number().int().min(0).max(5000).default(500),
  RESERVATION_HOLD_SECONDS: z.coerce.number().int().min(5).max(300).default(30),
})

export const env = envSchema.parse(process.env)
