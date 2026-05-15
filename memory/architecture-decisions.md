# Architecture Decisions

The project follows the conventions in `docs/architecture.md` and `docs/code-guidelines.md`, but intentionally keeps the domain small.

Runtime and framework:

- Node.js.
- TypeScript.
- Strict ESM.
- Express 5.
- Zod for environment and request validation.
- Mongoose for MongoDB.
- `redis` package for Redis.
- `dotenv` for local `.env` loading.

Current source layout:

- `src/index.ts`: app bootstrap, Mongo/Redis startup, seed, shutdown.
- `src/router.ts`: top-level routes.
- `src/config/env.ts`: `.env` loading and Zod validation.
- `src/services/mongo.service.ts`: Mongo connection helpers.
- `src/services/redis.service.ts`: Redis client and connection helpers.
- `src/modules/ticket/*`: the single demo domain.

Important implementation choices:

- No authentication, permissions, email, or Mongo-heavy CRUD modules for now.
- Event details are persisted in MongoDB and seeded at startup.
- Redis caches event details with a fixed TTL.
- Redis owns stock/reservation state only when `USE_REDIS=true`.
- When `USE_REDIS=false`, stock/reservation state is process memory and event details always come from MongoDB.
- Mongo lookup delay is artificial and configurable so the Redis benefit is obvious in a live demo.

