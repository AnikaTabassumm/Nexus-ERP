# API guide

Base URL: `http://127.0.0.1:8000/api/`

Authenticate with `Authorization: Bearer <access-token>`.

## Authentication
`POST /auth/token/`
```json
{"username":"admin","password":"your-password"}
```
Returns `access` and `refresh`.

`GET /auth/me/` returns the current user and company.

## Products
`GET /products/` list current-company products.
`POST /products/` create product:
```json
{"sku":"SKU-100","name":"Cement 50kg","description":"","unit_price":"450.00","is_active":true}
```

## Warehouses
`GET /warehouses/`
`POST /warehouses/`:
```json
{"name":"Main Warehouse","code":"WH-01","location":"Dhaka"}
```

## Orders
`GET /orders/`
`POST /orders/`:
```json
{"partner":4,"items":[{"product":2,"quantity":5}]}
```
`POST /orders/{id}/change_status/`:
```json
{"status":"approved"}
```

## Partner portal
`GET /partner/orders/` returns only the authenticated partner's orders.

## Notifications and health
`GET /notifications/`
`GET /health/`

All IDs are illustrative. The server validates company ownership and partner association.
