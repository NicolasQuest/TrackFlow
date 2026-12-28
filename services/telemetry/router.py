"""Recepción de eventos de telemetría: valida, filtra y guarda."""

import logging
import os
import time

from fastapi import APIRouter, HTTPException
from pydantic import ValidationError
from sqlalchemy.dialects.postgresql import insert
from telemetry.analysis import events_per_day, error_rate_by_type, auth_failure_rate, page_load_by_metric
from datetime import datetime, timedelta, timezone
from db import telemetry_engine
from models import TelemetryEventRow
from schemas import TelemetryEvent, LaxBatch

TELEMETRY_ENDPOINT = os.getenv("TELEMETRY_ENDPOINT", "http://localhost:8000/telemetry/events")

logger = logging.getLogger("api.telemetry")
router = APIRouter(prefix="/telemetry", tags=["telemetry"])

STOCK = {"warehouse", "client_id", "product_id", "product_category", "quantity"}
SERVICE = "backoffice"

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


def to_row(event: TelemetryEvent) -> dict:
    """Traduce un evento validado a una fila de `telemetry_events`."""
    return {
        "id": event.eventId,
        "timestamp": event.timestamp,
        "event_type": event.event_type,
        "service": SERVICE,
        "session_id": event.sessionId,
        "request_id": event.requestId,
        "user_id": event.userId,
        "tags": event.properties,
    }

@router.post("/events")
def receive_events(batch: LaxBatch):
    """Valida evento a evento e inserta los válidos en una sola operación."""
    rows = []

    for raw in batch.events:
        try:
            event = TelemetryEvent.model_validate(raw)
        except ValidationError:
            continue
        safe = filter_event(event)
        if safe:
            rows.append(to_row(safe))

    stored = 0

    if rows:
        statement = (
            insert(TelemetryEventRow)
            .values(rows)
            .on_conflict_do_nothing(index_elements=["id"])
            .returning(TelemetryEventRow.id)
        )
        with telemetry_engine.begin() as conn:
            stored = len(conn.execute(statement).fetchall())

    received = len(batch.events)
    rejected = received - stored
    logger.info("Telemetría: received=%d stored=%d rejected=%d", received, stored, rejected)
    return {"received": received, "stored": stored, "rejected": rejected}

CACHE_TTL = 60
report_cache: dict = {}

def to_utc(value: datetime) -> datetime:
    """Convierte la fecha a UTC; si no trae zona, se asume UTC."""
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)

@router.get("/report")
def get_report(start_date: datetime | None = None, end_date: datetime | None = None):
    """Devuelve las métricas técnicas del periodo, con caché de 60 segundos."""
    key = (start_date, end_date)
    cached = report_cache.get(key)
    if cached and time.monotonic() - cached[0] < CACHE_TTL:
        return cached[1]

    end = to_utc(end_date) if end_date else datetime.now(timezone.utc)
    start = to_utc(start_date) if start_date else end - timedelta(days=7)
    if start >= end:
        raise HTTPException(status_code=400, detail="start_date debe ser anterior a end_date")

    report = {
        "period": {"from": start.isoformat(), "to": end.isoformat()},
        "metrics": {
            "events_per_day": events_per_day(start, end),
            "error_rate_by_type": error_rate_by_type(start, end),
            "auth_failure_rate": auth_failure_rate(start, end),
            "page_load_by_metric": page_load_by_metric(start, end),
        },
    }
    report_cache[key] = (time.monotonic(), report)
    return report