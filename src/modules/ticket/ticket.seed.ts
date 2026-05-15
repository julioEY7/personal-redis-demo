import { ticketEvents } from '@/modules/ticket/ticket.data.js'
import { TicketEventModel } from '@/modules/ticket/ticket.model.js'

export const seedTicketEvents = async () => {
  await Promise.all(
    ticketEvents.map(event =>
      TicketEventModel.updateOne(
        { slug: event.id },
        {
          $setOnInsert: {
            slug: event.id,
            name: event.name,
            totalTickets: event.totalTickets,
          },
        },
        {
          upsert: true,
        }
      ).exec()
    )
  )
}
