# Current State

Implemented files of interest:

- `package.json`
- `.env.example`
- `README.md`
- `src/config/env.ts`
- `src/index.ts`
- `src/services/mongo.service.ts`
- `src/services/redis.service.ts`
- `src/modules/ticket/ticket.handler.ts`
- `src/modules/ticket/ticket.model.ts`
- `src/modules/ticket/ticket.seed.ts`
- `src/modules/ticket/ticket.routes.ts`

Verification completed:

- `npm install` was run successfully.
- `npm run build` passes.

Known environment notes:

- Docker was intentionally removed from the project.
- The user will provide MongoDB and Redis servers externally.
- `node_modules/` is ignored.
- `.env` is ignored.

Current endpoints:

- `GET /health`
- `GET /events`
- `GET /events/:eventId`
- `POST /events/:eventId/reserve`
- `GET /reservations/:reservationId`
- `POST /reservations/:reservationId/confirm`
- `DELETE /reservations/:reservationId/cancel`
- `GET /debug/redis/event/:eventId`

