
from rest_framework.permissions import BasePermission
from .models import User


class IsCompanyMember(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.company_id
        )


class IsCompanyAdmin(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (
                request.user.is_superuser
                or request.user.role == User.Role.COMPANY_ADMIN
            )
        )


class CanManageInventory(BasePermission):
    """
    Only company admins and employees can manage inventory.
    External partners cannot access inventory management.
    """

    def has_permission(self, request, view):
        user = request.user

        return bool(
            user
            and user.is_authenticated
            and user.company_id
            and user.role in [
                User.Role.COMPANY_ADMIN,
                User.Role.EMPLOYEE,
            ]
        )
