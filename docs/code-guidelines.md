# Code Guidelines

These guidelines describe the coding standard used by this API. Use them when extending this project or when creating a new API with the same conventions.

## Runtime and Language

- Use Node.js with TypeScript and ESM.
- Keep `package.json` configured with `"type": "module"`.
- Use `module` and `moduleResolution` set to `NodeNext`.
- Use strict TypeScript settings.
- Use path alias `@/*` for imports from `src/*`.
- Include `.js` extensions in local TypeScript imports because the project emits ESM for Node.

```ts
import { notFound } from '@/common/errors/http.errors.js'
import type { User } from '@/modules/user/user.types.js'
```

## Formatting and Style

- Prefer single quotes.
- Do not use semicolons.
- Use named exports for application code.
- Use default exports only for route instances, config factories, or established local patterns.
- Keep comments rare and useful. Add comments for non-obvious behavior, not for simple assignments.
- Prefix intentionally unused parameters with `_`.
- Keep files focused on one responsibility.
- Avoid unrelated refactors in feature changes.

## File Naming

Use lowercase, dot-separated file names by responsibility:

- `*.routes.ts` for Express route declarations.
- `*.api.ts` for HTTP adapters.
- `*.handler.ts` for business logic and persistence orchestration.
- `*.model.ts` for Mongoose model exports.
- `*.mongo.schema.ts` for reusable Mongoose schemas.
- `*.schema.ts` or `*.zod.schema.ts` for request validation schemas.
- `*.types.ts` for TypeScript domain types and enums.
- `*.errors.ts` for module-level error messages.
- `*.utils.ts` for small pure helpers scoped to a module.

## Module Layout

Group domain code under `src/modules/<domain>/`.

```text
src/modules/example/
  example.api.ts
  example.errors.ts
  example.handler.ts
  example.model.ts
  example.routes.ts
  example.schema.ts
  example.types.ts
  example.utils.ts
```

Only create files that are needed. For small modules, fewer files are acceptable, but keep the route, API, and handler responsibilities separate.

## Route Layer

Routes should only compose middleware and bind endpoints to API functions.

- Use `Router()` from Express.
- Attach authentication and authorization before validation and API handlers.
- Validate request payloads with `validatePayload`.
- Keep route files free of business logic.

```ts
exampleRoutes.post(
  '/create',
  authBearer(UserPermissions.EXAMPLE_ALL, UserPermissions.EXAMPLE_CREATE),
  validatePayload(exampleSchema, 'body'),
  createExampleAPI
)
```

## API Layer

API functions are HTTP adapters.

- Read `request.body`, `request.params`, `request.query`, `request.file`, and headers.
- Convert request input into handler arguments.
- Call one or more handlers.
- Set the HTTP status code and response body.
- Do not implement database queries or business rules here.
- Let errors throw so the centralized error handler can format them.

```ts
export const getExampleAPI = async (request: Request, response: Response) => {
  const {
    params: { id },
  } = request

  const example = await getExampleByIdHandler(id as string, false, true)
  response.status(200).json(example)
}
```

For list endpoints, process query parameters through `processRequestFilter` and return the total count in the `total` response header.

```ts
const processedQuery = processRequestFilter(request.query)
const { total, examples } = await listExamplesHandler(processedQuery)
response.status(200).setHeader('total', total).json(examples)
```

## Handler Layer

Handlers contain business logic, database access, and cross-service orchestration.

- Validate MongoDB object IDs with shared helpers before querying by `_id`.
- Throw typed HTTP errors from `src/common/errors/http.errors.ts`.
- Return lean documents for read-only responses when hydration is not needed.
- Use hydrated documents only when instance behavior or mutation is needed.
- Use `.exec()` on Mongoose queries.
- Use `runValidators: true` for update operations that should enforce schema rules.
- Keep side effects explicit, such as sending mail after creating a user or access code.

```ts
export const getExampleByIdHandler = async (
  id: string,
  hydrated: boolean,
  force = false
) => {
  const objectId = validateObjectId(id)
  if (!objectId) throw badRequest(EXAMPLE_ERROR_INVALID_ID)

  const query = ExampleModel.findOne({ _id: objectId }).select('-__v')
  const example = hydrated ? await query.exec() : await query.lean().exec()

  if (!example && force) throw notFound(EXAMPLE_ERROR_NOT_FOUND)
  return example
}
```

## Validation

Use Zod for request validation at route boundaries.

- Schemas should be strict unless extra keys are intentionally accepted.
- Trim strings before validating required text fields.
- Use Spanish user-facing validation messages when matching this project.
- Use Mongoose validation as the persistence safety layer, not as the first API validation layer.
- Do not silently mutate `req.body` in validation middleware unless the project explicitly changes that pattern.

```ts
export const exampleSchema = z
  .object({
    name: z.string().trim().min(1, 'El nombre (name) es requerido'),
  })
  .strict()
```

## Errors

Use centralized `AppError` helpers.

- Use `badRequest` for invalid input or invalid identifiers.
- Use `unauthorized` for missing, invalid, or expired credentials.
- Use `forbidden` for authenticated users without permission.
- Use `notFound` when a requested entity does not exist.
- Use `conflict` for duplicate or incompatible state.
- Define module error message constants in `*.errors.ts`.
- Do not build ad hoc error response bodies in API handlers.

```ts
export const EXAMPLE_ERROR_NOT_FOUND = 'Example not found'
```

```ts
if (!example) throw notFound(EXAMPLE_ERROR_NOT_FOUND)
```

## Authentication and Authorization

Protect private routes with `authBearer`.

- Pass all permissions that may access the route.
- Define permissions in the user domain enum.
- Expect `authBearer` to validate the bearer token, session, user status, and permissions.
- Read the authenticated user from `request.user` only after `authBearer` has run.

## Data Modeling

Use Mongoose models for persistence.

- Export models from `*.model.ts`.
- Use reusable schemas from `*.mongo.schema.ts` when embedded documents are shared or complex.
- Enable timestamps for entities that need audit dates.
- Use collection names explicitly when the persisted collection name matters.
- Normalize searchable values at write time when needed.
- Store derived lookup fields such as normalized names, emails, or phone numbers when they are used for querying.

## Environment Configuration

Validate environment variables on startup with Zod.

- Keep validation in `src/config/env.ts`.
- Fail fast if required environment variables are missing or malformed.
- Use defaults only for safe values.
- Keep `.env.example`, `README.md`, and `env.ts` synchronized.
- Do not read required environment values in deep modules unless they are already validated at startup.

## Logging

Use the shared logger.

- Use lifecycle logs for startup, shutdown, and critical service state.
- Use regular info logs only when `APP_DEBUG` should control verbosity.
- Do not log secrets, passwords, access tokens, reset tokens, or full authorization headers.
- Include contextual metadata when logging errors or operational events.

## Middleware

Put shared Express middleware in `src/middleware/`.

- Middleware should do one job.
- Request IDs should be assigned before request logging.
- Request logging should avoid noisy development logs unless explicitly needed.
- File upload middleware should own upload limits and file parsing concerns.
- Error formatting belongs only in `error.handler.ts`.

## Services and Templates

Put external integrations in `src/services/`.

- Keep service wrappers small and reusable.
- Keep React Email templates in `src/templates/`.
- Render templates in handlers or dedicated mail services, not in route files.
- Send mail through the shared mail service.

## Build and Verification

Before finishing a code change:

- Run `npm run build`.
- Run any relevant tests when a real test suite exists.
- Check `git status --short` and review changed files.
- Do not commit generated build output unless the project explicitly requires it.

## New Feature Checklist

When adding a new domain feature:

1. Add or update domain types.
2. Add Zod schemas for incoming requests.
3. Add or update Mongoose schemas and models.
4. Add handlers for business logic and persistence.
5. Add API functions that adapt HTTP requests to handlers.
6. Add routes with auth, validation, and handlers.
7. Mount new route groups in `src/router.ts`.
8. Add module error constants.
9. Update environment docs if the feature needs config.
10. Run `npm run build`.
