import uuid
from sqlalchemy import String, ForeignKey, DateTime, Numeric, UniqueConstraint, CheckConstraint, Column, Index, Text, Integer, Date, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy import Enum as SQLEnum
from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime
from decimal import Decimal
import enum

from db import Base, TelemetryBase

class OrderStatus(enum.Enum):
    PENDING = "pendiente"
    SENT = "enviado"
    DELIVERED = "entregado"
    INCIDENT = "incidencia"
class Brand(Base):
    __tablename__ = "brands"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    country: Mapped[str] = mapped_column(String(2))

class Carrier(Base):
    __tablename__ = "carriers"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    country: Mapped[str] = mapped_column(String(2))

class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(50), unique=True)
    email: Mapped[str] = mapped_column(String(100), unique=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    brand_id: Mapped[int] = mapped_column(ForeignKey("brands.id"), index=True)

class Shipment(Base):
    __tablename__ = "shipments"

    id: Mapped[int] = mapped_column(primary_key=True)
    tracking_number: Mapped[str] = mapped_column(String(50), unique=True)
    status: Mapped[OrderStatus] = mapped_column(
      SQLEnum(
          OrderStatus,
          name="order_status_enum",  # Le asigna un nombre interno al tipo de dato directamente en el motor de tu base de datos.
          values_callable=lambda e: [m.value for m in e],
      ),
      default=OrderStatus.PENDING,
      nullable=False,
    )
    origin: Mapped[str] = mapped_column(String(100))
    destination: Mapped[str] = mapped_column(String(100))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)
    weight_kg: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    promised_at: Mapped[DateTime] = mapped_column(DateTime)
    delivered_at: Mapped[DateTime | None] = mapped_column(DateTime)

    brand_id: Mapped[int] = mapped_column(ForeignKey("brands.id"), index=True)
    carrier_id: Mapped[int] = mapped_column(ForeignKey("carriers.id"))

class Service(Base):
    __tablename__ = "services"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(100), unique=True)
    description: Mapped[str] = mapped_column(String(500))
    sort_order: Mapped[int] = mapped_column(index=True)

class Warehouse(Base):
    __tablename__ = "warehouses"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(100), unique=True)
    name: Mapped[str] = mapped_column(String(100))
    country: Mapped[str] = mapped_column(String(2))

class Product(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(primary_key=True)
    sku: Mapped[str] = mapped_column(String(100), unique=True)
    name: Mapped[str] = mapped_column(String(100))
    category: Mapped[str] = mapped_column(String(40))
    brand_id: Mapped[int] = mapped_column(ForeignKey("brands.id"), index=True)

class StockLevel(Base):
    __tablename__ = "stock_levels"
    __table_args__ = (
        UniqueConstraint("product_id", "warehouse_id"),
        CheckConstraint("quantity >= 0"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True)
    warehouse_id: Mapped[int] = mapped_column(ForeignKey("warehouses.id"), index=True)
    quantity: Mapped[int] = mapped_column(default=0)
    min_stock: Mapped[int] = mapped_column(default=0)

class InboundOrder(Base):
    __tablename__ = "inbound_orders"
    __table_args__ = (
        CheckConstraint("quantity > 0"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True)
    warehouse_id: Mapped[int] = mapped_column(ForeignKey("warehouses.id"), index=True)
    quantity: Mapped[int] = mapped_column()
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)

class OutboundOrder(Base):
    __tablename__ = "outbound_orders"
    __table_args__ = (
        CheckConstraint("quantity > 0"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True)
    warehouse_id: Mapped[int] = mapped_column(ForeignKey("warehouses.id"), index=True)
    quantity: Mapped[int] = mapped_column()
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)

class InventoryCount(Base):
    __tablename__ = "inventory_counts"
    __table_args__ = (
        CheckConstraint("counted_quantity >= 0 AND expected_quantity >= 0"),
    ) 
    
    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True)
    warehouse_id: Mapped[int] = mapped_column(ForeignKey("warehouses.id"), index=True)
    expected_quantity: Mapped[int] = mapped_column()
    counted_quantity: Mapped[int] = mapped_column()
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)

class TelemetryEventRow(TelemetryBase):
    __tablename__ = "telemetry_events"
    __table_args__ = (
        Index("idx_telemetry_events_timestamp", "timestamp"),
        Index("idx_telemetry_events_event_type", "event_type"),
        Index("idx_telemetry_events_tags", "tags", postgresql_using="gin"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    event_type = Column(Text, nullable=False)
    service = Column(Text, nullable=False)
    timestamp = Column(DateTime(timezone=True), nullable=False)
    session_id = Column(Text, nullable=False)
    request_id = Column(Text, nullable=False)
    user_id = Column(Integer)
    tags = Column(JSONB, nullable=False, default=dict)

class WeeklyPerformanceRow(TelemetryBase):
    __tablename__ = "weekly_warehouse_client_performance"
    __table_args__ = (
        UniqueConstraint("warehouse", "client_id", "week_start"),
        {"schema": "reporting"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    warehouse = Column(Text, nullable=False)
    client_id = Column(Text, nullable=False)
    week_start = Column(Date, nullable=False)
    inbound_units_count = Column(Integer, nullable=False)
    outbound_orders_count = Column(Integer, nullable=False)
    stockout_events_count = Column(Integer, nullable=False)
    discrepancy_events_count = Column(Integer, nullable=False)
    discrepancy_rate = Column(Numeric, nullable=False)
    computed_at = Column(DateTime(timezone=True), nullable=False)

class PipelineRunRow(TelemetryBase):
    __tablename__ = "pipeline_runs"
    __table_args__ = (
        # Solo puede haber una corrida en marcha a la vez.
        Index("one_running_pipeline", "status", unique=True, postgresql_where=text("status = 'running'")),
        {"schema": "reporting"},
    )

    run_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    started_at = Column(DateTime(timezone=True), nullable=False)
    finished_at = Column(DateTime(timezone=True))
    status = Column(Text, nullable=False)
    records_processed = Column(Integer, default=0, nullable=False)
    events_missing = Column(Integer)
    error_message = Column(Text)
    changes = Column(JSONB, nullable=False, default=list)
