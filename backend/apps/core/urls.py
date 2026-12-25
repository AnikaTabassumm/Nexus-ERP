from rest_framework.routers import DefaultRouter
from django.urls import path, include
from .views import ProductViewSet, WarehouseViewSet, InventoryViewSet, OrderViewSet, NotificationListView, DashboardView

router = DefaultRouter()
router.register("products", ProductViewSet, basename="product")
router.register("warehouses", WarehouseViewSet, basename="warehouse")
router.register("inventory", InventoryViewSet, basename="inventory")
router.register("orders", OrderViewSet, basename="order")

urlpatterns = [
    path("", include(router.urls)),
    path("notifications/", NotificationListView.as_view()),
    path("dashboard/", DashboardView.as_view()),
]
