# Next Ideas

Useful next steps:

- Add a small benchmark script that calls `GET /events/concert-redis` repeatedly with and without Redis and prints timings.
- Add a reset endpoint for demo use, such as `POST /debug/reset`, to clear Redis keys and reset stock.
- Add a simple endpoint that exposes current mode and config-safe demo values.
- Improve startup logging to show Mongo URL host/db and Redis enabled/disabled without leaking secrets.
- Add focused tests for the ticket handler if the demo starts growing.

Possible teaching additions:

- Show Redis TTL directly for reservation holds.
- Show Redis key names in debug output, already partly implemented.
- Demonstrate stock coordination by sending concurrent reservation requests.
- Add a small script that creates concurrent requests and shows no overselling with Redis.

Avoid for now:

- Auth and permissions.
- Email flows.
- Full CRUD admin APIs.
- Frontend UI.
- Docker Compose, unless the user asks to bring it back.

