"""Recepción de eventos de telemetría (stub: valida y responde, no guarda nada)."""

import logging
import os

from fastapi import APIRouter

from schemas import TelemetryBatch

TELEMETRY_ENDPOINT = os.getenv("TELEMETRY_ENDPOINT", "http://localhost:8000/telemetry/events")

logger = logging.getLogger("api.telemetry")
router = APIRouter(prefix="/telemetry", tags=["telemetry"])


@router.post("/events")
def receive_events(batch: TelemetryBatch):
    """Registra en el log los eventos del lote y devuelve cuántos son."""
    event = []
    for e in batch.events:
        event.append(e.event_type)

    quantity = len(event)

    logger.info("%d eventos recibidos: %s", quantity, event)
    return {"received": quantity}
