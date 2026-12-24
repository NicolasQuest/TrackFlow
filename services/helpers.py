"""Funciones auxiliares compartidas por los endpoints."""

from datetime import datetime
from models import Shipment
from fastapi import HTTPException

# Plazo de entrega prometido por defecto al crear un envío.
DEFAULT_DELIVERY_DAYS = 5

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


def order_rejection(status_code:int, code:str, message:str, **extra: int) -> HTTPException :
    """Construye el error con el que se rechaza una orden de entrada o de salida.

    No lanza el error, lo devuelve: quien la llama hace `raise order_rejection(...)`.
    El motivo va como código estable para que el front no tenga que interpretar
    el texto del mensaje.

    Args:
        status_code: Código de estado HTTP de la respuesta (404 o 409).
        code: Motivo del rechazo; es el `reason` del evento `order_rejected`
            (por ejemplo, `insufficient_stock`).
        message: Texto que se muestra al usuario.
        **extra: Datos adicionales del rechazo (por ejemplo, `available_quantity`).

    Returns:
        La excepción, con `code`, `message` y los datos adicionales en `detail`.
    """
    detail = {
        'code': code,
        'message': message,
        **extra,
         }
    return(HTTPException(status_code=status_code, detail= detail))
         