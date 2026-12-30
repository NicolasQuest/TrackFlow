import logging
import os
import time
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from decimal import Decimal
from uuid import uuid4

from anyio import from_thread
from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi_cache import FastAPICache
from fastapi_cache.backends.inmemory import InMemoryBackend
from fastapi_cache.decorator import cache
from auth import JWT_EXPIRES_MINUTES,  authenticate_user, create_access_token, get_current_brand_id, get_current_user
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from db import Base, engine, get_db
from helpers import (
    DEFAULT_DELIVERY_DAYS,
    serialize_shipment,
    today_midnight,
    order_rejection,
)
from models import Carrier, OrderStatus, Shipment, Service, Brand, StockLevel, Product, Warehouse, User, InboundOrder, OutboundOrder, InventoryCount
from schemas import ShipmentCreate, StatsResponse, LoginRequest, TokenResponse, InventoryItem, WarehouseItem, InboundOrderCreate, InboundOrderResponse, OutboundOrderCreate, OutboundOrderResponse, InventoryCountResponse, InventoryCountCreate, StockEditRequest
from telemetry.router import router as telemetry_router
from reporting.router import router as reporting_router

origins = os.environ["CORS_ORIGINS"].split(",")

@asynccontextmanager
async def lifespan(app:FastAPI):
    FastAPICache.init(InMemoryBackend())
    yield

app = FastAPI(lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
    allow_credentials=True,
)
app.include_router(telemetry_router)
app.include_router(reporting_router)
Base.metadata.create_all(bind=engine)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("api.timing")

def key_without_db(func, namespace: str = "", *, kwargs: dict, **_) -> str:
    parts = []
    for name, value in sorted(kwargs.items()):
        if name != "db":
            parts.append(f"{name}={value}")
    params = ",".join(parts)
    return f"{namespace}:{params}:"

@app.middleware("http")
async def timing_middleware(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    duration = (time.perf_counter() - start) * 1000  # ms

    logger.info(
        f"{request.method} {request.url.path} → {response.status_code} | {duration:.1f}ms"
    )
    return response


@app.get("/health")
async def health_check():
    return {"status": "ok"}

@app.post("/auth/login", response_model=TokenResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)):
    user = authenticate_user(db, body.username, body.password)
    if user is None:
        raise HTTPException(status_code=401, detail="credenciales inválidas")

    return {
        "access_token": create_access_token(user),
        "token_type": "bearer",
        "expires_in": JWT_EXPIRES_MINUTES * 60   
    }


@app.get("/kpis")
@cache(expire=60, namespace="kpis", key_builder=key_without_db)
def get_kpis(brand_id: int = Depends(get_current_brand_id), db: Session = Depends(get_db)):

    shipments_today = db.scalar(select(func.count()).select_from(Shipment).where(
        Shipment.brand_id == brand_id,
        Shipment.created_at >= today_midnight())
    )

    open_incidents = db.scalar(select(func.count()).select_from(Shipment).where(
        Shipment.brand_id == brand_id,
        Shipment.status == OrderStatus.INCIDENT
    ))

    on_time = db.scalar(select(func.count()).select_from(Shipment).where(
        Shipment.brand_id == brand_id,
        Shipment.status == OrderStatus.DELIVERED,
        Shipment.delivered_at <= Shipment.promised_at
    ))

    delivered = db.scalar(select(func.count()).select_from(Shipment).where(
        Shipment.brand_id == brand_id,
        Shipment.status == OrderStatus.DELIVERED
    ))

    on_time_pct = round(on_time / delivered * 100, 1) if delivered else 0.0

    return {
        "brand_id": brand_id,
        "shipments_today": shipments_today,
        "open_incidents": open_incidents,
        "on_time_pct": on_time_pct,
    }


@app.get("/shipments/weekly")
def get_weekly_shipments(brand_id: int = Depends(get_current_brand_id), db: Session = Depends(get_db)):

    today = today_midnight()
    start = today - timedelta(days=6)
    day = func.date(Shipment.created_at)

    rows = db.execute(select(
        day.label("day"), func.count().label("total"))
        .where(Shipment.brand_id == brand_id, Shipment.created_at >= start)
        .group_by(day)
        .order_by(day)
    ).all()

    # Los días sin envíos no salen en la consulta: se rellenan con 0 para que
    # el gráfico siempre reciba 7 puntos.
    totals = {row.day: row.total for row in rows}
    result = []
    for i in range(7):
        d = (start + timedelta(days=i)).date()
        result.append({"day": d.isoformat(), "total": totals.get(d, 0)})

    return result


@app.get("/shipments")
def list_shipments(
        brand_id: int = Depends(get_current_brand_id),
        status: OrderStatus | None = None,
        page: int = Query(1, ge=1),
        page_size: int = Query(20, ge=1, le=100),
        db: Session = Depends(get_db)
    ):

    query = select(Shipment, Carrier.name).join(Carrier).where(Shipment.brand_id == brand_id)
    if status is not None:
        query = query.where(Shipment.status == status)

    total = db.scalar(select(func.count()).select_from(query.subquery()))

    rows = db.execute(
        query.order_by(Shipment.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return {
        "items": [serialize_shipment(s, carrier_name) for s, carrier_name in rows],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@app.post("/shipments", status_code=201)
def create_shipment(body: ShipmentCreate, brand_id: int = Depends(get_current_brand_id), db: Session = Depends(get_db)):
    carrier = db.get(Carrier, body.carrier_id)
    if carrier is None:
        raise HTTPException(status_code=404, detail="Transportista no encontrado")

    now = datetime.now()
    shipment = Shipment(
        tracking_number=f"TF-{uuid4().hex[:8].upper()}",
        status=OrderStatus.PENDING,
        origin=body.origin,
        destination=body.destination,
        weight_kg=Decimal(str(body.weight_kg)),
        created_at=now,
        promised_at=now + timedelta(days=DEFAULT_DELIVERY_DAYS),
        brand_id=brand_id,
        carrier_id=body.carrier_id,
    )

    db.add(shipment)
    db.commit()
    db.refresh(shipment)

    from_thread.run(FastAPICache.clear, f"kpis:brand_id={brand_id}:")
    from_thread.run(FastAPICache.clear, "stats")

    return serialize_shipment(shipment, carrier.name)

@app.get("/services")
@cache(expire=3600, namespace="services", key_builder=key_without_db)
def list_services(db: Session = Depends(get_db)):

    services = db.scalars(select(Service).order_by(Service.sort_order)).all()
    return [
        { "title": s.title, "description": s.description }
        for s in services
    ]

@app.get("/stats", response_model = StatsResponse)
@cache(expire=300, namespace="stats", key_builder=key_without_db)
def get_stats(db: Session = Depends(get_db)):
    row = db.execute(select(
        func.count().label("total"),
        func.count().filter(Shipment.status == OrderStatus.DELIVERED).label("delivered"),
        func.count().filter(
            Shipment.status == OrderStatus.DELIVERED,
            Shipment.delivered_at <= Shipment.promised_at
        ).label("on_time")
        ).select_from(Shipment)).one()

    on_time_pct = round(row.on_time / row.delivered * 100, 1) if row.delivered else 0.0
    brands = db.scalar(select(func.count()).select_from(Brand))
    carriers = db.scalar(select(func.count()).select_from(Carrier))
    countries = db.scalar(select(func.count(func.distinct(Brand.country))))

    return {
        "shipments_total": row.total,
        "on_time_pct": on_time_pct,
        "brands": brands,
        "carriers": carriers,
        "countries": countries,
    }

@app.get("/inventory", response_model = list[InventoryItem])
def list_inventory(
    brand_id: int = Depends(get_current_brand_id),
    db: Session = Depends(get_db)
):
    """Devuelve el stock de la marca del usuario, una fila por SKU y almacén.

    La marca sale del token (nunca de un parámetro). No se cachea: el stock
    cambia con cada orden y la consulta es barata.
    """
    return db.execute(
        select(
            Product.sku,
            Product.name,
            Product.category,
            Warehouse.code.label("warehouse"),
            Warehouse.name.label("warehouse_name"),
            StockLevel.quantity,
            StockLevel.min_stock,
        )
        .select_from(StockLevel)
        .join(Product, StockLevel.product_id == Product.id)
        .join(Warehouse, StockLevel.warehouse_id == Warehouse.id)
        .where(Product.brand_id == brand_id)
        .order_by(Product.sku, Warehouse.code)
    ).all()

@app.get("/warehouses", response_model=list[WarehouseItem], dependencies=[Depends(get_current_user)])
@cache(expire=3600, namespace="warehouses", key_builder=key_without_db)
def list_warehouses(db: Session = Depends(get_db)):
    """Devuelve los almacenes de TrackFlow (iguales para todas las marcas).

    Exige sesión, pero el usuario no entra en la clave de caché: la respuesta
    es la misma para todos y se guarda 1 hora.
    """
    return db.scalars(select(Warehouse).order_by(Warehouse.code)).all()

@app.post("/inbound-orders", status_code=201, response_model = InboundOrderResponse)
def create_inbound_order(body: InboundOrderCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):

    product = db.scalars(
        select(Product).where(Product.sku == body.sku, Product.brand_id == current_user.brand_id)
    ).first()
    if product is None:
        raise order_rejection(404, "sku_not_found", "SKU no encontrado")
    
    warehouse = db.scalars(
        select(Warehouse).where(Warehouse.code == body.warehouse)
    ).first()

    if warehouse is None:
        raise order_rejection(404, "warehouse_not_found", "Warehouse no encontrado")

    stock_level = db.scalars(
        select(StockLevel).where(StockLevel.product_id == product.id, StockLevel.warehouse_id == warehouse.id).with_for_update()
    ).first()
    if stock_level is None:
        stock_level = StockLevel(product_id = product.id, warehouse_id = warehouse.id, quantity= 0, min_stock = 0)
        db.add(stock_level)

    inbound_order = InboundOrder(product_id = product.id, warehouse_id = warehouse.id, quantity= body.quantity, user_id = current_user.id)
    stock_level.quantity += body.quantity
    new_quantity = stock_level.quantity
    db.add(inbound_order)
    db.commit()
    db.refresh(inbound_order)

    return {
        "id": inbound_order.id,
        "sku": product.sku,
        "warehouse": warehouse.code,
        "quantity": inbound_order.quantity,
        "new_quantity": stock_level.quantity
    }
        
@app.post("/outbound-orders", status_code=201, response_model = OutboundOrderResponse)
def create_outbound_order(body: OutboundOrderCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    threshold_triggered = False
    product = db.scalars(
        select(Product).where(Product.sku == body.sku, Product.brand_id == current_user.brand_id)
    ).first()
    if product is None:
        raise order_rejection(404, "sku_not_found", "SKU no encontrado")
    
    warehouse = db.scalars(
        select(Warehouse).where(Warehouse.code == body.warehouse)
    ).first()

    if warehouse is None:
        raise order_rejection(404, "warehouse_not_found", "Warehouse no encontrado")

    stock_level = db.scalars(
        select(StockLevel).where(StockLevel.product_id == product.id, StockLevel.warehouse_id == warehouse.id).with_for_update()
    ).first()
    if stock_level is None:
        raise order_rejection(404, "no_stock_row", "El producto no tiene stock en ese almacén")

    if stock_level.quantity < body.quantity:
        raise order_rejection(
            409,
            "insufficient_stock",
            f"No hay suficiente stock en el almacén, stock disponible: {stock_level.quantity}",
            available_quantity=stock_level.quantity,
        )

    outbound_order = OutboundOrder(product_id = product.id, warehouse_id = warehouse.id, quantity= body.quantity, user_id = current_user.id)
    previous_quantity = stock_level.quantity
    stock_level.quantity -= body.quantity
    new_stock_level = stock_level.quantity
    threshold_triggered = previous_quantity >= stock_level.min_stock and stock_level.quantity < stock_level.min_stock
    db.add(outbound_order)
    db.commit()
    db.refresh(outbound_order)

    return {
        "id": outbound_order.id,
        "sku": product.sku,
        "warehouse": warehouse.code,
        "quantity": outbound_order.quantity,
        "new_quantity": new_stock_level,
        "min_stock": stock_level.min_stock,
        "threshold_triggered": threshold_triggered
    }
        

@app.post("/inventory/counts", status_code=201, response_model = InventoryCountResponse)
def count_inventory(body:InventoryCountCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    product = db.scalars(
        select(Product).where(Product.sku == body.sku, Product.brand_id == current_user.brand_id)
    ).first()
    if product is None:
        raise HTTPException(status_code=404, detail="SKU no encontrado")

    warehouse = db.scalars(
        select(Warehouse).where(Warehouse.code == body.warehouse)
    ).first()
    if warehouse is None:
        raise HTTPException(status_code=404, detail="Warehouse no encontrado")

    stock = db.scalars(
        select(StockLevel).where(StockLevel.product_id == product.id, StockLevel.warehouse_id == warehouse.id)
    ).first()
    if stock is None:
        raise HTTPException(status_code=404, detail="El producto no tiene stock en ese almacén")

    difference = body.counted_quantity - stock.quantity
    discrepancy = difference != 0
    inventory_count = InventoryCount(
        product_id=product.id,
        warehouse_id=warehouse.id,
        expected_quantity=stock.quantity,
        counted_quantity=body.counted_quantity,
        user_id=current_user.id,
    )
    db.add(inventory_count)
    db.commit()
    db.refresh(inventory_count)

    return {
        "id": inventory_count.id,
        "sku": product.sku,
        "warehouse": warehouse.code,
        "expected_quantity": inventory_count.expected_quantity,
        "counted_quantity": inventory_count.counted_quantity,
        "difference": difference,
        "discrepancy": discrepancy,
    }

@app.patch("/inventory/{sku}/stock")
def edit_stock(sku: str, body: StockEditRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Rechaza siempre la edición directa del stock.

    El stock solo cambia con órdenes de entrada o de salida. Comprueba que el
    SKU sea de la marca del usuario (404 si no, para no revelar productos de
    otros clientes) y responde 409 sin modificar nada.
    """
    product = db.scalars(
        select(Product).where(Product.sku == sku, Product.brand_id == current_user.brand_id)
    ).first()
    if product is None:
        raise HTTPException(status_code=404, detail="SKU no encontrado")

    raise HTTPException(status_code=409, detail="El stock no se edita directamente: usa una orden de entrada o de salida")
