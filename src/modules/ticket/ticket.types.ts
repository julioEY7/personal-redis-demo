export type TicketEvent = {
  id: string
  name: string
  totalTickets: number
}

export type ReservationStatus = 'active' | 'confirmed' | 'cancelled' | 'expired'

export type Reservation = {
  id: string
  eventId: string
  userId: string
  quantity: number
  status: ReservationStatus
  createdAt: string
  expiresAt: string
}
