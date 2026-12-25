from django.db import transaction
from decimal import Decimal
from rest_framework import serializers
from .models import (User, Product, Warehouse, InventoryTransaction, Order,
                     OrderItem, Notification, PartnerProfile)

class UserSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(source="company.name", read_only=True)
    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "role", "company", "company_name"]

class ProductSerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields = ["id", "sku", "name", "description", "unit_price", "is_active", "created_at"]
        read_only_fields = ["id", "created_at"]

class WarehouseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Warehouse
        fields = ["id", "name", "code", "location"]

class InventoryTransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = InventoryTransaction
        fields = ["id", "product", "warehouse", "kind", "quantity", "note", "created_at"]
        read_only_fields = ["id", "created_at"]

class OrderItemInputSerializer(serializers.Serializer):
    product = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all())
    quantity = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))

class OrderSerializer(serializers.ModelSerializer):
    partner = serializers.PrimaryKeyRelatedField(queryset=User.objects.all(), required=False)
    items = OrderItemInputSerializer(many=True, write_only=True, required=False)
    lines = serializers.SerializerMethodField()
    partner_name = serializers.CharField(source="partner.username", read_only=True)
    total = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    class Meta:
        model = Order
        fields = ["id", "reference", "partner", "partner_name", "status", "notes", "items", "lines", "total", "created_at", "updated_at"]
        read_only_fields = ["id", "reference", "status", "created_at", "updated_at", "total"]
    def get_lines(self, obj):
        return [{"product": x.product_id, "product_name": x.product.name,
                 "quantity": str(x.quantity), "unit_price": str(x.unit_price)} for x in obj.items.select_related("product")]
    def validate(self, attrs):
        request = self.context["request"]
        partner = attrs.get("partner")

        if request.user.role == User.Role.PARTNER:
            attrs["partner"] = request.user
        else:
            if not partner:
                raise serializers.ValidationError({
                    "partner": "Please select a partner for this order."
                })

            if (
                partner.company_id != request.user.company_id
                or partner.role != User.Role.PARTNER
            ):
                raise serializers.ValidationError({
                    "partner": "Select a partner belonging to your company."
                })

        for item in attrs.get("items", []):
            product = item["product"]

            if (
                product.company_id != request.user.company_id
                or not product.is_active
            ):
                raise serializers.ValidationError({
                    "items": "Products must be active and belong to your company."
                })

        return attrs
    @transaction.atomic
    def create(self, validated_data):
        items = validated_data.pop("items", [])
        request = self.context["request"]
        validated_data["company"] = request.user.company
        validated_data["reference"] = f"NX-{request.user.company_id}-{__import__('uuid').uuid4().hex[:8].upper()}"
        order = Order.objects.create(**validated_data)
        for item in items:
            OrderItem.objects.create(order=order, product=item["product"],
                                     quantity=item["quantity"], unit_price=item["product"].unit_price)
        return order

class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ["id", "title", "message", "is_read", "created_at"]
