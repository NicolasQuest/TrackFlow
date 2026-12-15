"""Modelos de Pydantic: validan el cuerpo (JSON)"""

from pydantic import BaseModel, Field


class ShipmentCreate(BaseModel):
    """Datos que envía el cliente para crear un envío.

    El resto de campos (tracking, estado, fechas) los decide el servidor.
    """

    brand_id: int
    carrier_id: int
    origin: str = Field(min_length=1, max_length=100)
    destination: str = Field(min_length=1, max_length=100)
    weight_kg: float = Field(gt=0, le=100)

class StatsResponse(BaseModel):
    """ Datos de las estadisticas de pedidos """

    shipments_total: int = Field(ge=0)
    on_time_pct: float = Field(ge=0, le=100)
    brands: int = Field(ge = 0)
    carriers: int = Field(ge = 0)
    countries: int = Field(ge = 0)