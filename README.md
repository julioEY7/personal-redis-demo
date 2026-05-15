# Personal Redis Demo

Small Express + TypeScript API for teaching Redis business use cases with a ticket reservation flow.
MongoDB is the source of truth for event details. Redis is used as a cache and as shared runtime state for reservations.

## What It Shows

- Redis as a cache in front of MongoDB event reads.
- Redis as shared runtime state for available stock.
- A `USE_REDIS` switch to compare Redis-backed behavior with direct MongoDB reads and process memory.
- Atomic stock reservation with `WATCH` / `MULTI`.
- Short-lived reservation holds with TTL.
- Expiry cleanup with a sorted set.
- Debug endpoints that expose Redis keys, values, and TTLs.

## Run

```bash
cp .env.example .env
npm install
npm run dev
```

The API starts on `http://localhost:3000`.

Set `APP_DB_URL` in `.env` to the MongoDB server you want to use. The default value is `mongodb://localhost:27017/personal-redis-demo`.

Set `REDIS_URL` in `.env` to the Redis server you want to use. The default value is `redis://localhost:6379`.

Set `MONGO_LOOKUP_DELAY_MS` to make MongoDB reads intentionally slower for the demo. Redis cache hits do not use this delay.

Set `USE_REDIS=false` to run the same API without Redis. In that mode, event details are read directly from MongoDB every time, while ticket stock and reservations live only in the Node.js process memory, reset on restart, and are not shared across multiple API instances.

## Demo Flow

```bash
curl http://localhost:3000/health
curl http://localhost:3000/events
curl http://localhost:3000/events/concert-redis
curl http://localhost:3000/events/concert-redis

curl -X POST http://localhost:3000/events/concert-redis/reserve \
  -H 'content-type: application/json' \
  -d '{"userId":"ana","quantity":2}'

curl http://localhost:3000/debug/redis/event/concert-redis
curl -X POST http://localhost:3000/reservations/<reservationId>/confirm
```

Call `GET /events/concert-redis` twice with `USE_REDIS=true`. The first response should show `"detailsSource":"mongo"` and the second should show `"detailsSource":"redis-cache"`.
