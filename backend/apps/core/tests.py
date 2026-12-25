from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken
from .models import Company, User, Product, Warehouse, Order, PartnerProfile

class TenantIsolationTests(TestCase):
    def setUp(self):
        self.a = Company.objects.create(name="Alpha Ltd", code="alpha")
        self.b = Company.objects.create(name="Beta Ltd", code="beta")
        self.admin_a = User.objects.create_user(username="admina", password="TestPass!234", company=self.a, role="company_admin")
        self.admin_b = User.objects.create_user(username="adminb", password="TestPass!234", company=self.b, role="company_admin")
        self.product_a = Product.objects.create(company=self.a, sku="A-1", name="Alpha item", unit_price="10")
        Product.objects.create(company=self.b, sku="B-1", name="Beta item", unit_price="20")
        self.client = APIClient()
    def auth(self, user):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {str(RefreshToken.for_user(user).access_token)}")
    def test_products_are_company_scoped(self):
        self.auth(self.admin_a)
        response = self.client.get("/api/products/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["results"]), 1)
        self.assertEqual(response.data["results"][0]["sku"], "A-1")
    def test_health_endpoint(self):
        response = self.client.get("/api/health/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "ok")

class PartnerIsolationTests(TestCase):
    def setUp(self):
        self.company = Company.objects.create(name="Partner Co", code="partner-co")
        self.partner = User.objects.create_user(username="partner1", password="TestPass!234", company=self.company, role="partner")
        PartnerProfile.objects.create(user=self.partner, company=self.company, business_name="Partner One", partner_code="P1")
        self.other = User.objects.create_user(username="partner2", password="TestPass!234", company=self.company, role="partner")
        self.order1 = Order.objects.create(company=self.company, partner=self.partner, reference="NX-1")
        self.order2 = Order.objects.create(company=self.company, partner=self.other, reference="NX-2")
        self.client = APIClient()
    def test_partner_only_sees_own_orders(self):
        token = RefreshToken.for_user(self.partner).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {str(token)}")
        response = self.client.get("/api/partner/orders/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual([x["reference"] for x in response.data["results"]], ["NX-1"])
