# Architecture

This document describes the API architecture used by this project. It is intended as a blueprint for creating new services that follow the same standard.

## Overview

The project is a modular Node.js API built with:

- Express 5 for HTTP routing and middleware.
- TypeScript with strict ESM output.
- Mongoose for MongoDB persistence.
- Zod for request and environment validation.
- Centralized error handling with a shared `AppError`.
- Bearer-token session authentication with permission-based authorization.
- React Email and Nodemailer for transactional email.

The architecture favors thin HTTP adapters, domain-focused handlers, explicit validation, and shared infrastructure utilities.

## Request Lifecycle

```text
HTTP request
  -> express.json()
  -> helmet()
  -> cors()
  -> express.urlencoded()
  -> requestId
  -> requestLoggerMiddleware
  -> static public assets
  -> router
  -> route middleware
  -> API function
  -> handler function
  -> model/service
  -> response
  -> errorHandler, when an error is thrown
```

The application entrypoint is `src/index.ts`. It validates environment variables, creates the Express app, installs global middleware, mounts the router, installs the error handler, starts the HTTP server, and connects to MongoDB.

## Source Tree

```text
src/
  common/
    constants/       Shared constants.
    errors/          AppError and HTTP error factories.
    utils/           Shared utility functions.
    logger.ts        Shared logger.
  config/
    cors.ts          CORS config factory.
    env.ts           Environment schema and loader.
  middleware/
    *.ts             Express middleware.
  modules/
    auth/            Authentication and reset password flow.
    customer/        Customer domain.
    session/         Session domain.
    user/            User and permissions domain.
  services/
    *.ts             External service wrappers.
  templates/
    *.tsx            React Email templates and template routes.
  types/
    *.d.ts           Global type augmentation.
  index.ts           Application entrypoint.
  router.ts          Top-level route composition.
```

## Layer Responsibilities

### Routes

Routes declare the public HTTP surface of a module.

They are responsible for:

- HTTP method and path.
- Authentication and authorization middleware.
- Payload validation middleware.
- Connecting endpoints to API functions.

They should not contain business logic, database queries, or response shaping beyond middleware composition.

### API Functions

API functions adapt Express requests and responses to domain handlers.

They are responsible for:

- Reading params, body, query, files, headers, and request metadata.
- Calling handlers with typed arguments.
- Returning status codes, headers, and JSON responses.

They should stay thin. If logic becomes reusable or domain-specific, move it into a handler or utility.

### Handlers

Handlers own domain behavior.

They are responsible for:

- Business rules.
- Database reads and writes.
- Entity lookup and existence checks.
- Calling external services when part of a domain workflow.
- Throwing application errors.

Handlers may call other handlers when a workflow crosses module boundaries, such as auth creating sessions or reset-password flows updating user credentials.

### Models and Schemas

Mongoose models define persistence.

They are responsible for:

- Collection shape.
- Required fields and persistence-level validation.
- Indexes and uniqueness.
- Embedded document structure.
- Timestamps and discriminator configuration.

Zod schemas validate API input before data reaches handlers. Mongoose schemas protect the database layer.

### Services

Services wrap external integrations.

They are responsible for:

- Mail delivery.
- Geolocation lookup.
- Template rendering helpers.
- Any third-party client setup.

Services should not know about Express route details.

### Middleware

Middleware handles request-level cross-cutting concerns.

Current examples include:

- Request ID creation.
- Request logging.
- Bearer authentication and permission checks.
- Payload validation.
- Multer file parsing.
- Rate limiting.
- Centralized error handling.

## Top-Level Routing

`src/router.ts` mounts module routers:

```ts
router.use('/auth', authRoutes)
router.use('/user', userRoutes)
router.use('/customer', customerRoutes)
```

Development-only routes may be conditionally mounted:

```ts
if (process.env.NODE_ENV === 'development') {
  router.use('/templates', templatesRoutes)
}
```

The final route should pass a `notFound` error into the centralized error handler.

## Error Architecture

All thrown errors are normalized by `src/middleware/error.handler.ts`.

The error handler:

- Preserves known `AppError` instances.
- Converts Zod errors to `VALIDATION_ERROR`.
- Converts common Mongoose errors to HTTP responses.
- Hides internal messages for non-exposed 5xx errors.
- Includes `requestId` in the response when available.
- Logs error context through the shared logger.

Application code should throw errors through helpers:

```ts
throw badRequest('Invalid identifier')
throw unauthorized('Unauthorized')
throw forbidden('Forbidden')
throw notFound('Resource not found')
throw conflict('Duplicate resource')
```

## Authentication Architecture

Authentication is session-based bearer auth.

The `authBearer` middleware:

1. Reads the `Authorization: Bearer <token>` header.
2. Looks up the session by access token.
3. Loads the session user.
4. Rejects missing, invalid, or banned users.
5. Checks route permissions.
6. Attaches the user to `request.user`.

Routes express access rules by passing accepted permissions:

```ts
authBearer(UserPermissions.USER_ALL, UserPermissions.USER_CREATE)
```

Permission definitions live in the user domain because permissions describe user capabilities.

## Validation Architecture

There are three validation layers:

1. Environment validation in `src/config/env.ts`.
2. Request validation with Zod schemas and `validatePayload`.
3. Persistence validation through Mongoose schemas.

Environment validation happens at startup and should fail fast.

Request validation happens in routes:

```ts
validatePayload(createCustomerSchema, 'body')
validatePayload(deleteCustomerPhoneSchema, 'params')
```

Persistence validation remains in Mongoose models to protect database writes and enforce invariants.

## Data Access Patterns

Use Mongoose models directly from handlers.

Common patterns:

- Use `findOne` plus `.lean()` for read-only API responses.
- Use hydrated documents when later code needs document behavior.
- Use `findOneAndUpdate` for updates.
- Use `runValidators: true` on updates that must enforce schema rules.
- Use `Promise.all` when count and list queries can run in parallel.
- Exclude sensitive fields such as `password` and internal fields such as `__v`.

List endpoints use a common filter parser:

```text
request.query -> processRequestFilter -> list handler -> { total, items }
```

The API returns the collection as JSON and sends the total count in the `total` response header.

## Configuration Architecture

Configuration is loaded from environment variables and validated with Zod.

Rules:

- Required values must be declared in `env.ts`.
- Conditional values should be enforced with `superRefine`.
- The app should not start when config is invalid.
- `.env.example` and README docs must reflect `env.ts`.
- Use Railway-compatible environment variables for production deployments.

The app chooses a MongoDB URL based on runtime phase:

```ts
APP_PHASE === 'build' && APP_DB_PUBLIC_URL ? APP_DB_PUBLIC_URL : APP_DB_URL
```

## Email Architecture

Transactional email is split into:

- React Email templates in `src/templates/`.
- Rendering with `@react-email/render`.
- Delivery through `src/services/nodemailer.ts`.
- Domain workflows in handlers.

For example, user creation and reset-password flows generate credentials or access codes, render a template, and send mail through the shared mail service.

## Adding a New Module

Create a module under `src/modules/<name>/`.

Recommended module files:

```text
<name>.api.ts
<name>.errors.ts
<name>.handler.ts
<name>.model.ts
<name>.routes.ts
<name>.schema.ts
<name>.types.ts
<name>.utils.ts
```

Implementation order:

1. Define domain types and enums.
2. Define persistence model and reusable Mongoose schemas.
3. Define Zod request schemas.
4. Implement handlers.
5. Implement API functions.
6. Compose routes with auth and validation.
7. Mount the module router in `src/router.ts`.
8. Run `npm run build`.

## Endpoint Design

The current API uses action-oriented route names:

```text
POST   /user/create
PUT    /user/update/:id
GET    /user/list
GET    /user/get/:id
PATCH  /customer/update/details/:id
PUT    /customer/set-phone/:id
DELETE /customer/delete-phone/:id/:normalized_e164
```

When extending this project, follow the existing route naming style for consistency. If creating a brand-new project, choose either this action-oriented style or a resource-oriented REST style, then apply it consistently across all modules.

## Operational Baseline

The minimum verification command is:

```bash
npm run build
```

The current project does not define a real test runner. New projects should add one early if behavior is expected to grow, especially for handlers, validation schemas, and permission checks.
