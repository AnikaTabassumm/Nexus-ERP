# Database model summary

- Company 1—many User, Product, Warehouse, Order, AuditLog
- User 1—0/1 PartnerProfile
- Warehouse 1—many InventoryTransaction
- Product 1—many InventoryTransaction and OrderItem
- Order 1—many OrderItem
- User 1—many Notification and AuditLog (actor)

Money uses decimal fields. Inventory changes are represented as transactions rather than silently overwriting historical stock. This MVP calculates on-hand stock from transaction sums; a high-volume deployment may introduce a reconciled stock-balance table with locking and reconciliation jobs.
