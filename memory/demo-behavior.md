# Demo Behavior

Key environment variables:

- `USE_REDIS=true`: enables Redis cache and Redis-backed reservation state.
- `USE_REDIS=false`: disables Redis; event details come from MongoDB every time, reservation state is process memory.
- `APP_DB_URL`: MongoDB connection string.
- `REDIS_URL`: Redis connection string.
- `MONGO_LOOKUP_DELAY_MS`: artificial delay applied only to Mongo event-detail lookups.
- `RESERVATION_HOLD_SECONDS`: TTL duration for reservation holds.

Expected cache demo:

1. Start with `USE_REDIS=true`.
2. Call `GET /events/concert-redis`.
3. First response should include `detailsSource: "mongo"` and should pay `MONGO_LOOKUP_DELAY_MS`.
4. Call `GET /events/concert-redis` again.
5. Second response should include `detailsSource: "redis-cache"` and skip the artificial Mongo delay.

Expected no-Redis comparison:

1. Start with `USE_REDIS=false`.
2. Call `GET /events/concert-redis` multiple times.
3. Every response should include `detailsSource: "mongo"` and pay the artificial delay.

Reservation flow:

- `POST /events/:eventId/reserve` creates a temporary hold.
- `POST /reservations/:reservationId/confirm` confirms it.
- `DELETE /reservations/:reservationId/cancel` cancels it and restores stock.
- `GET /debug/redis/event/:eventId` exposes Redis keys and active reservations in Redis mode.

