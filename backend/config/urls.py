from django.contrib import admin
from django.urls import path, include
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from apps.core.views import MeView, HealthView, PartnerOrderListView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/auth/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("api/auth/me/", MeView.as_view(), name="me"),
    path("api/health/", HealthView.as_view(), name="health"),
    path("api/partner/orders/", PartnerOrderListView.as_view(), name="partner-orders"),
    path("api/", include("apps.core.urls")),
]
