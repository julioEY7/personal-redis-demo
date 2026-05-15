# Project Context

This project is a small Redis teaching demo for junior backend developers.

The goal is not to build a full production API. The goal is to make Redis concepts visible through a simple business workflow that is easy to run, inspect, and explain.

Core demo idea:

- Ticket/event reservation flow.
- MongoDB is the source of truth for event details.
- Redis is used as a fast cache and as shared runtime state for reservation/stock coordination.
- `USE_REDIS` allows running the same API with or without Redis to compare behavior.

The main teaching message:

> Redis is not just a cache. It can coordinate short-lived business state with atomic operations, expiration, and shared visibility across backend instances.

