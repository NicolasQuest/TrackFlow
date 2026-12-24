"""Recepción de eventos de telemetría (stub: valida, filtra y responde, no guarda nada)."""

import logging
import os

from fastapi import APIRouter

from schemas import TelemetryBatch, TelemetryEvent

TELEMETRY_ENDPOINT = os.getenv("TELEMETRY_ENDPOINT", "http://localhost:8000/telemetry/events")

logger = logging.getLogger("api.telemetry")
router = APIRouter(prefix="/telemetry", tags=["telemetry"])

STOCK = {"warehouse", "client_id", "product_id", "product_category", "quantity"}

# Propiedades que admite cada evento del front. Es la misma lista que `ALLOWED` en
# `uis/backoffice/services/guardrail.ts`: si cambia una, cambia la otra.
ALLOWED = {
    "inbound_order_created": STOCK | {"order_id"},
    "outbound_order_created": STOCK | {"order_id"},
    "stock_threshold_triggered": STOCK | {"new_quantity", "min_stock"},
    "direct_stock_edit_rejected": STOCK,
    "inventory_count_registered": STOCK | {"count_id", "expected_quantity", "counted_quantity", "discrepancy"},
    "inventory_discrepancy_detected": STOCK | {"count_id", "expected_quantity", "counted_quantity"},
    "order_rejected": STOCK | {"order_type", "reason", "status_code", "available_quantity"},
    "page_viewed": {"path", "section", "client_id"},
    "page_load_recorded": {"path", "metric", "value", "client_id"},
    "frontend_error_captured": {"error_name", "message", "fingerprint", "path", "client_id"},
    "login_succeeded": {"client_id"},
    "login_failed": {"reason", "username_hash"},
    "session_expired": {"reason", "path"},
}


def filter_event(event: TelemetryEvent) -> TelemetryEvent | None:
    """Aplica la lista blanca a un evento.

    El navegador ya filtra, pero cualquiera puede llamar a la API sin pasar por él.

    Args:
        event: Evento recibido.

    Returns:
        El evento solo con sus propiedades permitidas, o `None` si no se admite.
    """
    allowed = ALLOWED.get(event.event_type)
    if allowed is None:
        return None

    properties = {name: value for name, value in event.properties.items() if name in allowed}
    if len(properties) < len(event.properties):
        logger.warning("Propiedades no permitidas descartadas en %s", event.event_type)
    return event.model_copy(update={"properties": properties})


@router.post("/events")
def receive_events(batch: TelemetryBatch):
    """Filtra los eventos del lote, registra en el log los admitidos y devuelve cuántos son."""
    event = []
    for e in batch.events:
        safe = filter_event(e)
        if safe:
            event.append(safe.event_type)

    quantity = len(event)
    discarded = len(batch.events) - quantity

    logger.info("%d eventos recibidos: %s", quantity, event)
    if discarded:
        logger.warning("%d eventos no permitidos descartados", discarded)
    return {"received": quantity}
