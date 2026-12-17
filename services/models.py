from sqlalchemy import String, ForeignKey, DateTime, Numeric, func
from sqlalchemy import Enum as SQLEnum
from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime
from decimal import Decimal
import enum

from db import Base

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

