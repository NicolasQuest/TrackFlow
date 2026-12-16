"""Funciones auxiliares compartidas por los endpoints."""

from datetime import datetime

from fastapi import HTTPException
from sqlalchemy.orm import Session

from models import Brand, Shipment

# Plazo de entrega prometido por defecto al crear un envío.
DEFAULT_DELIVERY_DAYS = 5


def get_brand_or_404(db: Session, brand_id: int) -> Brand:
    """Devuelve la marca con ese id o lanza un 404 si no existe."""
    brand = db.get(Brand, brand_id)
    if brand is None:
        raise HTTPException(status_code=404, detail="Marca no encontrada")
    return brand


def today_midnight() -> datetime:
    """Devuelve la medianoche (00:00) de hoy."""
    return datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)


def serialize_shipment(shipment: Shipment, carrier_name: str) -> dict:
    """Convierte un envío a un diccionario listo para devolver como JSON.

    El enum pasa a su texto, el peso (Decimal) a float y las fechas a ISO 8601.
    `delivered_at` es None mientras el envío no se ha entregado.
    """
    return {
        "id": shipment.id,
        "tracking_number": shipment.tracking_number,
        "carrier": carrier_name,
        "origin": shipment.origin,
        "destination": shipment.destination,
        "status": shipment.status.value,
        "weight_kg": float(shipment.weight_kg),
        "created_at": shipment.created_at.isoformat(),
        "promised_at": shipment.promised_at.isoformat(),
        "delivered_at": shipment.delivered_at.isoformat() if shipment.delivered_at else None,
    }
