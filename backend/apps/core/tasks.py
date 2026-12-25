
import logging

from celery import shared_task
from django.db.models import Sum, Q

from .models import Order, Notification, InventoryTransaction

logger = logging.getLogger(__name__)


@shared_task(bind=True, autoretry_for=(Exception,), retry_backoff=True, max_retries=3)
def notify_order_status_changed(self, order_id, new_status):
    try:
        order = Order.objects.select_related("partner").get(pk=order_id)

        status_messages = {
            "submitted": "Your order has been submitted.",
            "approved": "Your order has been approved.",
            "shipped": "Your order has been shipped.",
            "completed": "Your order has been completed.",
            "cancelled": "Your order has been cancelled.",
        }

        message = status_messages.get(
            new_status,
            f"Your order status has changed to {new_status}."
        )

        Notification.objects.create(
            user=order.partner,
            title="Order status updated",
            message=f"Order {order.reference}: {message}"
        )

        logger.info(
            "Notification created for order %s with status %s",
            order.reference,
            new_status
        )

        return {
            "order_id": order_id,
            "status": new_status,
            "notification_created": True
        }

    except Order.DoesNotExist:
        logger.warning("Order %s no longer exists", order_id)
        return {
            "order_id": order_id,
            "notification_created": False
        }


@shared_task
def check_low_stock():
    totals = InventoryTransaction.objects.values(
        "company_id", "product_id"
    ).annotate(
        incoming=Sum("quantity", filter=Q(kind="in")),
        outgoing=Sum("quantity", filter=Q(kind="out")),
    )

    low = []

    for row in totals:
        stock = (row["incoming"] or 0) - (row["outgoing"] or 0)

        if stock <= 5:
            low.append({
                "company_id": row["company_id"],
                "product_id": row["product_id"],
                "quantity": str(stock)
            })

    logger.info(
        "Low stock scan completed; %s products at/below threshold",
        len(low)
    )

    return low
