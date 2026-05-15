import mongoose from 'mongoose'

import { env } from '@/config/env.js'

export const connectMongo = async () => {
  await mongoose.connect(env.APP_DB_URL)
}

export const disconnectMongo = async () => {
  await mongoose.disconnect()
}
