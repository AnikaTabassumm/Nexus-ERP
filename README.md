# Nexus ERP
A learning-oriented, multi-tenant ERP and external partner portal built with Django REST Framework, Next.js, PostgreSQL, Celery and Redis.

> **Project status:** Complete, runnable MVP foundation. This repository includes working authentication, company-scoped data access, inventory, order workflows, partner access, audit records, asynchronous tasks, tests, and setup documentation. It is not a production-certified ERP. Review the security checklist and run the tests before deployment.

## Features
- Custom user model with company membership and roles (`company_admin`, `employee`, `partner`)
- JWT authentication using SimpleJWT
- Company-scoped products, warehouses, inventory and orders
- Partner portal API with partner-specific order visibility
- Order status workflow and audit logging
- Celery tasks for order notifications and scheduled low-stock checks
- PostgreSQL via Docker Compose
- Next.js App Router frontend with login, dashboard, inventory, orders and partner views
- Django API tests and frontend setup

## Architecture
`Next.js` → `Django REST Framework` → `PostgreSQL`

`Django` → `Redis` broker → `Celery worker` (background work)

The frontend uses bearer access tokens for this local learning MVP. For a public production system, move authentication to secure, HttpOnly cookies with CSRF protection and review refresh-token storage.

## Quick start (Windows CMD)
1. Install Python 3.11+, Node.js 20+, Git and Docker Desktop.
2. Open CMD in the extracted `nexus-erp` directory.
3. Start PostgreSQL and Redis:
   ```cmd
   docker compose up -d db redis
   ```
4. Set up backend:
   ```cmd
   cd backend
   py -3.11 -m venv .venv
   .venv\Scripts\activate
   python -m pip install --upgrade pip
   pip install -r requirements.txt
   copy .env.example .env
   python manage.py migrate
   python manage.py createsuperuser
   python manage.py runserver
   ```
5. In a second CMD window, start Celery:
   ```cmd
   cd backend
   .venv\Scripts\activate
   celery -A config worker -l info --pool=solo
   ```
6. In a third CMD window, start frontend:
   ```cmd
   cd frontend
   copy .env.example .env.local
   npm install
   npm run dev
   ```
7. Open `http://localhost:3000`. Django admin: `http://127.0.0.1:8000/admin/`; API: `http://127.0.0.1:8000/api/`.

### Create sample company data
After creating a superuser, use Django admin to create a Company, then create users and assign their `company` and `role`. Add warehouses and products. To create a partner user, set role to `partner`, then create a PartnerProfile linking that user to the company. Create orders through the API or admin.

## API overview
- `POST /api/auth/token/` — obtain JWT
- `POST /api/auth/token/refresh/` — refresh JWT
- `GET /api/auth/me/` — current user
- `GET/POST /api/products/` — company products
- `GET/POST /api/warehouses/` — company warehouses
- `GET/POST /api/orders/` — internal orders
- `GET /api/partner/orders/` — partner's orders
- `POST /api/orders/{id}/change_status/` — update order state
- `GET /api/notifications/` — user's notifications
- `GET /api/health/` — health check

## Tests
```cmd
cd backend
.venv\Scripts\activate
python manage.py test
```

## Important security notes
- Never commit `.env`, API keys, passwords, database dumps or real customer data.
- `DEBUG=False`, strong `SECRET_KEY`, HTTPS, secure cookie settings, allowed hosts and database backups are mandatory before deployment.
- Add rate limiting, email verification, password reset, object-level permission tests, observability and a formal threat model before production.
- Use migrations committed to source control. Do not edit production database tables manually.
- Celery tasks in this MVP log/record work; configure a real email provider before claiming emails are delivered.
