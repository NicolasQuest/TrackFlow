"""Modelos de Pydantic: validan el cuerpo (JSON)"""

from typing import Annotated, Any
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field
from uuid import UUID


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
    """Orden de entrada que envía el cliente (`POST /inbound-orders`).

    `warehouse` es el código del almacén (por ejemplo `zaragoza`). La cantidad
    va de 1 a 100; el usuario y la fecha los pone el servidor.
    """
    sku: Annotated[str, Field(max_length=100)]
    warehouse: Annotated[str, Field(max_length=50)]
    quantity: int = Field(gt=0, le=100)

class InboundOrderResponse(BaseModel):
    """Respuesta de `POST /inbound-orders`: la orden creada y el stock resultante.

    Attributes:
        quantity: Unidades que sumó la orden.
        new_quantity: Stock que queda en ese almacén tras la orden.
    """
    sku: str
    warehouse:str
    quantity: int
    id: int
    new_quantity: int

class OutboundOrderCreate(BaseModel):
    """Orden de salida que envía el cliente (`POST /outbound-orders`).

    Igual que la de entrada: `warehouse` es el código del almacén y la cantidad
    va de 1 a 100. La API responde 409 si no hay stock suficiente.
    """
    sku: Annotated[str, Field(max_length=100)]
    warehouse: Annotated[str, Field(max_length=50)]
    quantity: int = Field(gt=0, le=100)

class OutboundOrderResponse(BaseModel):
    """Respuesta de `POST /outbound-orders`: la orden creada, el stock resultante y el aviso de mínimo.

    Attributes:
        quantity: Unidades que restó la orden.
        new_quantity: Stock que queda en ese almacén tras la orden.
        min_stock: Mínimo configurado para ese SKU en ese almacén.
        threshold_triggered: `True` si la salida dejó el stock por debajo del
            mínimo (cruzó el umbral); si ya estaba por debajo, es `False`.
    """
    sku: str
    warehouse:str
    quantity: int
    id: int
    new_quantity: int
    min_stock: int
    threshold_triggered: bool

class InventoryCountCreate(BaseModel):
    """Conteo físico de un SKU en un almacén (`POST /inventory/counts`).

    `counted_quantity` puede ser 0: un almacén sin unidades es un conteo válido.
    """
    sku: Annotated[str, Field(max_length=100)]
    warehouse: Annotated[str, Field(max_length=50)]
    counted_quantity: int = Field(ge=0, le=100000)

class InventoryCountResponse(BaseModel):
    """Resultado de un conteo: lo que decía el sistema, lo contado y la diferencia."""
    id: int
    sku: str
    warehouse: str
    expected_quantity: int
    counted_quantity: int
    difference: int
    discrepancy: bool

class StockEditRequest(BaseModel):
    """Intento de fijar el stock directamente (`PATCH /inventory/{sku}/stock`).

    El sistema siempre lo rechaza con un 409: el stock solo cambia con órdenes.
    """
    warehouse: Annotated[str, Field(max_length=50)]
    quantity: int = Field(ge=-100000, le=100000)


class TelemetryEvent(BaseModel):
    """Envelope común de todos los eventos (apartado 2.1 del plan de telemetría).

    Los ocho campos son obligatorios. Los nombres son los del contrato
    (`docs/telemetry/event-schemas.json`): camelCase, salvo `event_type`.

    Attributes:
        eventId: Identificador único (UUID); permite detectar eventos reenviados.
        timestamp: Momento de la captura (no del envío), con zona horaria.
        sessionId: Sesión del usuario, o una anónima antes del login.
        requestId: Identificador de correlación de una misma acción.
        userId: Id interno del usuario; `None` si no está identificado.
        event_type: Tipo de evento, en formato `entidad_acción`.
        schemaVersion: Versión semver del esquema del evento (por ejemplo, `1.0.0`).
        properties: Datos propios del evento, según su allowlist.
    """
    model_config = ConfigDict(extra="forbid")
    eventId: UUID
    timestamp: AwareDatetime
    sessionId: str
    requestId: str
    userId: int | None
    event_type: str
    schemaVersion: str
    properties: dict[str, Any]
    

class TelemetryBatch(BaseModel):
    """Lote de eventos que envía el front (`POST /telemetry/events`).

    Attributes:
        events: Eventos del lote; si uno no es válido, se rechaza el lote entero.
    """
    events: list[TelemetryEvent]
