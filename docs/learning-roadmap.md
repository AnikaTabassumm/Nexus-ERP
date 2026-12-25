# Learning roadmap for the developer

1. Trace login: Next.js login form → SimpleJWT token endpoint → protected DRF endpoint.
2. Read `CompanyScopedViewSet` and explain why tenant filtering belongs in the backend.
3. Trace order creation: serializer validation → database transaction → `transaction.on_commit` → Celery task.
4. Add a `StockLevel`/reorder threshold model and test low-stock alerts.
5. Add a proper partner-facing order creation UI and document upload with file validation.
6. Replace localStorage JWT with secure HttpOnly cookie authentication plus CSRF protection.
7. Add CI (GitHub Actions), coverage reporting, linting and dependency scanning.
8. Add load tests and database indexes based on query plans.

Do not claim a technology or feature on your CV until you can demonstrate and explain it.
