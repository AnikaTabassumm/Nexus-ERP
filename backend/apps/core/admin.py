from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import Company, User, PartnerProfile, Warehouse, Product, InventoryTransaction, Order, OrderItem, AuditLog, Notification

@admin.register(User)
class CustomUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (("Nexus ERP", {"fields": ("company", "role")}),)
    add_fieldsets = UserAdmin.add_fieldsets + (("Nexus ERP", {"fields": ("company", "role")}),)

admin.site.register([Company, PartnerProfile, Warehouse, Product, InventoryTransaction, Order, OrderItem, AuditLog, Notification])
