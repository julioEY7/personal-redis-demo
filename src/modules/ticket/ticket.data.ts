import type { TicketEvent } from '@/modules/ticket/ticket.types.js'

export const ticketEvents: TicketEvent[] = [
  {
    id: 'concert-redis',
    name: 'Redis Live Concert',
    totalTickets: 20,
  },
  {
    id: 'workshop-cache',
    name: 'Backend Cache Workshop',
    totalTickets: 10,
  },
]
