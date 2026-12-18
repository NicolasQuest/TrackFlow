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
    """Respuesta de `POST /auth/login`: el JWT y cuánto tiempo es válido.

    Attributes:
        access_token: JWT firmado; se envía como `Authorization: Bearer <token>`.
        token_type: Tipo de token; siempre `"bearer"`.
        expires_in: Segundos de validez desde que se emite.
    """
    access_token: str
    token_type: str
    expires_in: int

class InventoryItem(BaseModel):
    """Stock de un SKU en un almacén (una fila de `GET /inventory`)."""
    sku: str
    name: str
    category: str
    warehouse: str # código (los_angeles, zaragoza)
    warehouse_name: str     # nombre para mostrar
    quantity: int
    min_stock: int

class WarehouseItem(BaseModel):
    """Un almacén (una fila de `GET /warehouses`)."""
    code: str
    name: str
    country: str

class InboundOrderCreate(BaseModel):
    sku: Annotated[str, Field(max_length=100)]
    warehouse: Annotated[str, Field(max_length=50)]
    quantity: int = Field(gt=0, le=100)

class InboundOrderResponse(BaseModel):
    sku: str
    warehouse:str
    quantity: int
    id: int
    new_quantity: int

class OutboundOrderCreate(BaseModel):
    sku: Annotated[str, Field(max_length=100)]
    warehouse: Annotated[str, Field(max_length=50)]
    quantity: int = Field(gt=0, le=100)

class OutboundOrderResponse(BaseModel):
    sku: str
    warehouse:str
    quantity: int
    id: int
    new_quantity: int
    threshold_triggered: bool