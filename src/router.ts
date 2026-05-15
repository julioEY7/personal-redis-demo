import { Router } from 'express'

import { notFound } from '@/common/errors/http.errors.js'
import ticketRoutes from '@/modules/ticket/ticket.routes.js'

const router = Router()

router.get('/health', (_request, response) => {
  response.status(200).json({ status: 'ok' })
})

router.use('/', ticketRoutes)

router.use((request, _response, next) => {
  next(notFound(`Route ${request.method} ${request.path} not found`))
})

export default router
