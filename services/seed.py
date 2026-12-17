"""Seed de datos de ejemplo para TrackFlow.

Rellena `carriers`, `brands` y `shipments` con datos ficticios pero coherentes
(volumen de envíos, estados, fechas, países) para poder medir latencias y
probar la caché con una base de datos que no esté vacía.

Uso (desde el contenedor del backend):

    docker compose exec services python seed.py            # 500 envíos
    docker compose exec services python seed.py 50000      # 50 000 envíos

El script es reproducible: usa una semilla fija, así que cada ejecución con el
mismo número de envíos genera exactamente los mismos datos (salvo las fechas,
que se calculan respecto a "ahora"). Es además re-ejecutable: vacía antes los
envíos, marcas, transportistas, servicios y usuarios (TRUNCATE ... RESTART IDENTITY CASCADE),
de modo que los id empiezan siempre en 1.

Crea un usuario por marca (`username` = nombre de la marca en minúsculas y sin
acentos, p. ej. `nordika`, `harbor-pine`; email `admin@<username>.example`). Todos
comparten la contraseña de la variable de entorno `SEED_USER_PASSWORD` (obligatoria,
se define en `.env`; el script falla si falta). Solo para desarrollo local.
"""

import os
import random
import re
import sys
import unicodedata
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from faker import Faker
from pwdlib import PasswordHash
from sqlalchemy import insert, text

from db import Base, SessionLocal, engine
from models import Brand, Carrier, OrderStatus, Service, Shipment, User

SEED = 42
BATCH_SIZE = 5000
HISTORY_DAYS = 90

# Los 8 transportistas del briefing: 3 de EE. UU., 3 de España y 2 locales.
CARRIERS = [
    ("UPS", "US"),
    ("FedEx", "US"),
    ("DHL US", "US"),
    ("Pacific Couriers", "US"),
    ("MRW", "ES"),
    ("SEUR", "ES"),
    ("DHL ES", "ES"),
    ("Cierzo Express", "ES"),
]

# Marcas cliente. El país decide desde qué almacén se envía.
BRANDS = [
    ("Nórdika", "ES"),
    ("Casa Alba", "ES"),
    ("Vela Sports", "ES"),
    ("Harbor & Pine", "US"),
    ("Sunset Supply", "US"),
    ("Brightside Goods", "US"),
]

# Servicios del catálogo público de la web (mismos textos que uis/website/lib/data.ts).
SERVICES = [
    ("Almacén", "Almacenamos tu inventario en Los Ángeles y Zaragoza, y preparamos y empaquetamos cada pedido."),
    ("Última milla", "Enviamos los pedidos a través de una red de 8 transportistas en Estados Unidos y España."),
    ("Devoluciones", "Gestionamos lo que ocurre cuando un producto vuelve: aprobación, recogida y reacondicionado."),
]

WAREHOUSES = {"US": "Los Ángeles, EE. UU.", "ES": "Zaragoza, España"}
COUNTRY_LABEL = {"US": "EE. UU.", "ES": "España"}


def slugify(name: str) -> str:
    """Convierte un nombre de marca en un identificador simple.

    Quita acentos y símbolos y sustituye los espacios por guiones:
    ``"Nórdika"`` -> ``"nordika"``, ``"Harbor & Pine"`` -> ``"harbor-pine"``.
    """
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", ascii_name.lower()).strip("-")


def build_users(brands: list[Brand]) -> list[User]:
    """Crea un usuario administrador por marca, con la contraseña ya hasheada (argon2).

    Debe llamarse después de `db.flush()` para que cada marca tenga su `id`.
    """
    password = os.environ.get("SEED_USER_PASSWORD")
    if not password:
        raise SystemExit("Falta SEED_USER_PASSWORD en el entorno (defínela en .env).")
    hashed = PasswordHash.recommended().hash(password)
    return [
        User(
            username=slugify(brand.name),
            email=f"admin@{slugify(brand.name)}.example",
            hashed_password=hashed,
            brand_id=brand.id,
        )
        for brand in brands
    ]


def pick_created_at(rng: random.Random, now: datetime) -> datetime:
    """Devuelve una fecha de creación dentro de los últimos `HISTORY_DAYS` días.

    Los fines de semana se aceptan con menos probabilidad, así que el gráfico
    semanal muestra más envíos de lunes a viernes.
    """
    while True:
        day = now - timedelta(days=rng.randint(0, HISTORY_DAYS - 1))
        if day.weekday() >= 5 and rng.random() < 0.6:
            continue
        return day.replace(
            hour=rng.randint(7, 20),
            minute=rng.randint(0, 59),
            second=rng.randint(0, 59),
            microsecond=0,
        )


def build_shipment(
    rng: random.Random,
    now: datetime,
    index: int,
    brands: list[Brand],
    carriers_by_country: dict[str, list[Carrier]],
    cities: dict[str, Faker],
) -> dict:
    """Construye un envío ficticio como diccionario listo para insertar.

    Reglas: el origen depende del país de la marca; el 85 % de los envíos son
    nacionales; el transportista es uno del país de destino; el estado y
    `delivered_at` dependen de la antigüedad (≈4 % incidencias, ≈92 % de las
    entregas a tiempo).
    """
    brand = rng.choice(brands)
    destination_country = (
        brand.country
        if rng.random() < 0.85
        else ("US" if brand.country == "ES" else "ES")
    )
    carrier = rng.choice(carriers_by_country[destination_country])

    created_at = pick_created_at(rng, now)
    cross_border = destination_country != brand.country
    promised_at = created_at + timedelta(days=rng.randint(5, 10) if cross_border else rng.randint(2, 5))

    status = OrderStatus.PENDING
    delivered_at = None
    if rng.random() < 0.04:
        status = OrderStatus.INCIDENT
    elif (now - created_at) >= timedelta(days=1):
        on_time = rng.random() < 0.92
        delta_hours = -rng.randint(0, 24) if on_time else rng.randint(24, 72)
        candidate = promised_at + timedelta(hours=delta_hours)
        if candidate <= now:
            status = OrderStatus.DELIVERED
            delivered_at = candidate
        else:
            status = OrderStatus.SENT

    weight = min(max(rng.lognormvariate(0.6, 0.7), 0.1), 30.0)

    return {
        "tracking_number": f"TF-{10000 + index}",
        "status": status,
        "origin": WAREHOUSES[brand.country],
        "destination": f"{cities[destination_country].city()}, {COUNTRY_LABEL[destination_country]}",
        "created_at": created_at,
        "promised_at": promised_at,
        "delivered_at": delivered_at,
        "weight_kg": Decimal(str(round(weight, 2))),
        "brand_id": brand.id,
        "carrier_id": carrier.id,
    }


def seed(total_shipments: int) -> None:
    """Vacía y vuelve a poblar transportistas, marcas, usuarios, servicios y `total_shipments` envíos."""
    rng = random.Random(SEED)
    Faker.seed(SEED)
    cities = {"US": Faker("en_US"), "ES": Faker("es_ES")}
    now = datetime.now(timezone.utc).replace(tzinfo=None)

    Base.metadata.create_all(bind=engine)

    with SessionLocal() as db:
        # TRUNCATE vacía las tablas de golpe y es mucho más rápido que DELETE.
        # RESTART IDENTITY reinicia los id (las marcas vuelven a ser 1..6) y
        # CASCADE vacía también cualquier tabla que dependa de estas por clave foránea.
        db.execute(text("TRUNCATE TABLE shipments, users, brands, carriers, services RESTART IDENTITY CASCADE"))

        carriers = [Carrier(name=name, country=country) for name, country in CARRIERS]
        brands = [Brand(name=name, country=country) for name, country in BRANDS]
        services = [
            Service(title=title, description=description, sort_order=order)
            for order, (title, description) in enumerate(SERVICES, start=1)
        ]
        db.add_all(carriers + brands + services)
        db.flush()  # asigna los id sin cerrar la transacción

        db.add_all(build_users(brands))

        carriers_by_country: dict[str, list[Carrier]] = {"US": [], "ES": []}
        for carrier in carriers:
            carriers_by_country[carrier.country].append(carrier)

        for start in range(0, total_shipments, BATCH_SIZE):
            end = min(start + BATCH_SIZE, total_shipments)
            rows = [
                build_shipment(rng, now, i, brands, carriers_by_country, cities)
                for i in range(start, end)
            ]
            db.execute(insert(Shipment), rows)
            print(f"  {end}/{total_shipments} envíos insertados")

        db.commit()

    print(
        f"Listo: {len(CARRIERS)} transportistas, {len(BRANDS)} marcas, "
        f"{len(SERVICES)} servicios, {len(BRANDS)} usuarios (uno por marca), "
        f"{total_shipments} envíos."
    )


if __name__ == "__main__":
    seed(int(sys.argv[1]) if len(sys.argv) > 1 else 500)
