"""Modelos de Pydantic: validan el cuerpo (JSON)"""

from typing import Annotated
from pydantic import BaseModel, Field


class ShipmentCreate(BaseModel):
    """Datos que envía el cliente para crear un envío.

    El resto de campos (tracking, estado, fechas) los decide el servidor.
    """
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

class LoginRequest(BaseModel):
    "Datos necesarios del login"
    username: Annotated[str, Field(max_length=50)]
    password:  Annotated[str, Field(max_length=128)]

class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    expires_in: int