# Architecture and design decisions

## Application boundaries
- `frontend/`: Next.js user interface. Internal users and partners use separate navigation areas.
- `backend/apps/core/`: domain models, API serializers, permissions, views and Celery tasks.
- PostgreSQL: persistent relational data.
- Redis: Celery broker and result backend.

## Tenant isolation
Every business record belongs to a `Company`. API querysets are filtered using the authenticated user's company. Partner order access is further restricted to orders whose `partner` equals the authenticated user. Never trust a company ID supplied by a client; derive tenant identity from the authenticated user.

This is application-level tenant isolation, not database row-level security. Production deployments handling high-risk multi-tenant data should consider PostgreSQL RLS and independent security review.

## Order lifecycle
`draft → submitted → approved → processing → shipped → completed`

`submitted/approved/processing` may transition to `cancelled` according to business policy. The API validates transitions and creates audit records.

## Background work
When an order is submitted, Django queues a Celery task. Celery uses Redis as broker. The sample task writes an application log and creates an in-app notification; external email delivery is deliberately not faked.

## Production evolution
Use a managed PostgreSQL service, TLS, secrets manager, secure cookie-based auth with CSRF, rate limiting, structured logs, metrics, tracing, backups/restore drills, CI, dependency scanning and security testing.
