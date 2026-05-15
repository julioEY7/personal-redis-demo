import { Schema, model } from 'mongoose'

const ticketEventSchema = new Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    totalTickets: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    collection: 'ticket_events',
    timestamps: true,
  }
)

export const TicketEventModel = model('TicketEvent', ticketEventSchema)
