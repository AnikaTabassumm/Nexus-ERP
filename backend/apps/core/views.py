from decimal import Decimal
from django.db import connection, transaction
from django.db.models import Sum, Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import User, Product, Warehouse, InventoryTransaction, Order, AuditLog, Notification
from .serializers import (UserSerializer, ProductSerializer, WarehouseSerializer,
                          InventoryTransactionSerializer, OrderSerializer, NotificationSerializer)
from .permissions import IsCompanyMember, IsCompanyAdmin, CanManageInventory
from .tasks import notify_order_status_changed

class HealthView(APIView):
    permission_classes = [permissions.AllowAny]
    def get(self, request):
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        return Response({"status": "ok", "database": "connected"})

class MeView(APIView):
    def get(self, request):
        return Response(UserSerializer(request.user).data)

class CompanyScopedViewSet(viewsets.ModelViewSet):
    permission_classes = [IsCompanyMember]
    def get_queryset(self):
        return self.queryset.filter(company=self.request.user.company)
    def perform_create(self, serializer):
        serializer.save(company=self.request.user.company)

class ProductViewSet(CompanyScopedViewSet):
    queryset = Product.objects.all().order_by("name")
    serializer_class = ProductSerializer
    def get_queryset(self):
        qs = super().get_queryset()
        active = self.request.query_params.get("active")
        if active is not None: qs = qs.filter(is_active=active.lower() == "true")
        search = self.request.query_params.get("search")
        if search: qs = qs.filter(Q(name__icontains=search) | Q(sku__icontains=search))
        return qs

class WarehouseViewSet(CompanyScopedViewSet):
    queryset = Warehouse.objects.all().order_by("name")
    serializer_class = WarehouseSerializer


class InventoryViewSet(viewsets.ModelViewSet):
    serializer_class = InventoryTransactionSerializer
    permission_classes = [CanManageInventory]
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        return InventoryTransaction.objects.filter(
            company=self.request.user.company
        ).select_related("product", "warehouse")

    def perform_create(self, serializer):
        from rest_framework.exceptions import ValidationError

        product = serializer.validated_data["product"]
        warehouse = serializer.validated_data["warehouse"]
        kind = serializer.validated_data["kind"]
        quantity = serializer.validated_data["quantity"]

        company_id = self.request.user.company_id

        if (
            product.company_id != company_id
            or warehouse.company_id != company_id
        ):
            raise ValidationError(
                "Product and warehouse must belong to your company."
            )

        if kind == InventoryTransaction.Kind.OUT:
            totals = InventoryTransaction.objects.filter(
                company_id=company_id,
                product=product,
                warehouse=warehouse,
            ).aggregate(
                stock_in=Sum(
                    "quantity",
                    filter=Q(kind=InventoryTransaction.Kind.IN)
                ),
                stock_out=Sum(
                    "quantity",
                    filter=Q(kind=InventoryTransaction.Kind.OUT)
                ),
            )

            available = (
                (totals["stock_in"] or Decimal("0.00"))
                - (totals["stock_out"] or Decimal("0.00"))
            )

            if quantity > available:
                raise ValidationError(
                    f"Insufficient stock. Available quantity: {available}"
                )

        serializer.save(
            company=self.request.user.company,
            created_by=self.request.user
        )

    @action(detail=False, methods=["get"], url_path="stock-summary")
    def stock_summary(self, request):
        rows = (
            InventoryTransaction.objects
            .filter(company_id=request.user.company_id)
            .values(
                "product_id",
                "product__sku",
                "product__name",
                "warehouse_id",
                "warehouse__name",
            )
            .annotate(
                stock_in=Sum(
                    "quantity",
                    filter=Q(kind=InventoryTransaction.Kind.IN)
                ),
                stock_out=Sum(
                    "quantity",
                    filter=Q(kind=InventoryTransaction.Kind.OUT)
                ),
                adjustments=Sum(
                    "quantity",
                    filter=Q(kind=InventoryTransaction.Kind.ADJUSTMENT)
                ),
            )
            .order_by("product__name", "warehouse__name")
        )

        results = []

        for row in rows:
            stock_in = row["stock_in"] or Decimal("0.00")
            stock_out = row["stock_out"] or Decimal("0.00")
            adjustments = row["adjustments"] or Decimal("0.00")

            results.append({
                "product_id": row["product_id"],
                "sku": row["product__sku"],
                "product_name": row["product__name"],
                "warehouse_id": row["warehouse_id"],
                "warehouse_name": row["warehouse__name"],
                "stock_in": stock_in,
                "stock_out": stock_out,
                "available_quantity": stock_in - stock_out,
                "adjustment_quantity": adjustments,
                "adjustments_pending_review": adjustments > 0,
            })

        return Response({
            "results": results,
            "note": "Adjustments are excluded from available stock until their direction is confirmed."
        })
  

class OrderViewSet(viewsets.ModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = [IsCompanyMember]
    http_method_names = ["get", "post", "head", "options"]
    def get_queryset(self):
        qs = Order.objects.filter(company=self.request.user.company).select_related("partner").prefetch_related("items__product")
        if self.request.user.role == User.Role.PARTNER:
            qs = qs.filter(partner=self.request.user)
        return qs
    @action(detail=False, methods=["get"], url_path="partners")
    def partners(self, request):
        if request.user.role == User.Role.PARTNER:
            return Response([
                {
                    "id": request.user.id,
                    "username": request.user.username
                }
            ])

        partners = User.objects.filter(
            company=request.user.company,
            role=User.Role.PARTNER
        ).order_by("username")

        return Response([
            {
                "id": partner.id,
                "username": partner.username
            }
            for partner in partners
        ])

    @action(detail=True, methods=["post"], url_path="change_status")
    def change_status(self, request, pk=None):
        if request.user.role == User.Role.PARTNER:
            return Response({"detail": "Partners cannot change order status."}, status=403)
        order = self.get_object()
        new_status = request.data.get("status")
        allowed = {
            "draft": ["submitted", "cancelled"],
            "submitted": ["approved", "cancelled"],
            "approved": ["processing", "cancelled"],
            "processing": ["shipped", "cancelled"],
            "shipped": ["completed"],
            "completed": [],
            "cancelled": [],
        }
        if new_status not in allowed.get(order.status, []):
            return Response({"detail": "Invalid order status transition."}, status=400)
        old = order.status
        order.status = new_status
        order.save(update_fields=["status", "updated_at"])
        AuditLog.objects.create(company=order.company, actor=request.user, action="order.status_changed",
            object_type="Order", object_id=str(order.pk), details={"from": old, "to": new_status})
        if new_status in ["submitted", "approved", "shipped", "completed", "cancelled"]:
            transaction.on_commit(
                lambda order_id=order.pk, status=new_status:
                notify_order_status_changed.delay(order_id, status)
            )
        return Response(self.get_serializer(order).data)

class PartnerOrderListView(generics.ListAPIView):
    serializer_class = OrderSerializer
    permission_classes = [IsCompanyMember]
    def get_queryset(self):
        if self.request.user.role != User.Role.PARTNER:
            return Order.objects.none()
        return Order.objects.filter(company=self.request.user.company, partner=self.request.user).prefetch_related("items__product")

class NotificationListView(generics.ListAPIView):
    serializer_class = NotificationSerializer
    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)

class DashboardView(APIView):
    permission_classes = [IsCompanyMember]
    def get(self, request):
        company_id = request.user.company_id
        orders = Order.objects.filter(company_id=company_id)
        products = Product.objects.filter(company_id=company_id)
        return Response({
            "products": products.count(),
            "orders": orders.count(),
            "pending_orders": orders.filter(status__in=["draft", "submitted", "approved", "processing"]).count(),
            "partners": User.objects.filter(company_id=company_id, role="partner").count(),
        })
