import logging
import time
from datetime import datetime, timedelta

from fastapi import Depends, FastAPI, HTTPException, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from db import Base, engine, get_db
from models import Brand, OrderStatus, Shipment

app = FastAPI()
Base.metadata.create_all(bind=engine)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("api.timing")

@app.get("/health")
async def health_check():
    return {"status": "ok"}

@app.middleware("http")
async def timing_middleware(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    duration = (time.perf_counter() - start) * 1000  # ms

    logger.info(
        f"{request.method} {request.url.path} → {response.status_code} | {duration:.1f}ms"
    )
    return response

def get_brand_or_404(db: Session, brand_id: int):
    brand = db.get(Brand, brand_id)
    if brand is None:
        raise HTTPException(status_code=404, detail="Marca no encontrada")
    return brand

def today_midnight():
    return datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)

@app.get("/kpis")
def get_kpis(brand_id: int, db: Session = Depends(get_db)):
    get_brand_or_404(db, brand_id)
    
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
def get_weekly_shipments(brand_id:int, db: Session = Depends(get_db)):
    get_brand_or_404(db, brand_id)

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

