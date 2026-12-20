"""Seed de datos de ejemplo para TrackFlow.

Rellena `carriers`, `brands` y `shipments` con datos ficticios pero coherentes
(volumen de envíos, estados, fechas, países) para poder medir latencias y
probar la caché con una base de datos que no esté vacía. También crea los
2 almacenes y el inventario (9 productos de 3 marcas, con su stock por almacén).

Uso (desde el contenedor del backend):

    docker compose exec services python seed.py            # 500 envíos
    docker compose exec services python seed.py 50000      # 50 000 envíos
    docker compose exec services python seed.py inventory  # solo almacenes e inventario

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
from sqlalchemy import insert, select, text

from db import Base, SessionLocal, engine
from models import Brand, Carrier, InboundOrder, InventoryCount, OrderStatus, OutboundOrder, Product, Service, Shipment, StockLevel, User, Warehouse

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

# Almacenes del inventario: (código, nombre, país).
INVENTORY_WAREHOUSES = [
    ("los_angeles", "Los Ángeles", "US"),
    ("zaragoza", "Zaragoza", "ES"),
]

# Inventario de ejemplo: 9 productos de 3 marcas (3 por marca, mezclando
# categorías). Cada uno lleva su stock por almacén como (cantidad, mínimo).
# Hay 5 filas por debajo del mínimo (una a cero) para que la tabla muestre
# estados distintos. Las marcas se buscan por nombre (los id no se fijan aquí).
# (marca, sku, nombre, categoría, {código de almacén: (cantidad, mínimo)})
INVENTORY = [
    ("Nórdika", "NOR-TSHIRT-M", "Camiseta de algodón talla M", "moda",
     {"zaragoza": (140, 30), "los_angeles": (12, 30)}),
    ("Nórdika", "NOR-JACKET-L", "Chaqueta ligera talla L", "moda",
     {"zaragoza": (60, 15), "los_angeles": (22, 10)}),
    ("Nórdika", "NOR-SERUM-30", "Sérum facial 30 ml", "cosmética",
     {"zaragoza": (85, 25), "los_angeles": (0, 25)}),
    ("Harbor & Pine", "HP-EARBUD-01", "Auriculares bluetooth", "electrónica",
     {"los_angeles": (210, 40), "zaragoza": (18, 40)}),
    ("Harbor & Pine", "HP-CHARGER-65", "Cargador USB-C 65 W", "electrónica",
     {"los_angeles": (95, 30), "zaragoza": (45, 20)}),
    ("Harbor & Pine", "HP-HOODIE-L", "Sudadera con capucha talla L", "moda",
     {"los_angeles": (70, 25), "zaragoza": (30, 25)}),
    ("Brightside Goods", "BG-LIPBALM-4", "Bálsamo labial (pack de 4)", "cosmética",
     {"los_angeles": (320, 60), "zaragoza": (75, 30)}),
    ("Brightside Goods", "BG-SUNCREAM-50", "Crema solar SPF 50", "cosmética",
     {"los_angeles": (120, 40), "zaragoza": (38, 40)}),
    ("Brightside Goods", "BG-SPEAKER-MINI", "Altavoz bluetooth mini", "electrónica",
     {"los_angeles": (55, 20), "zaragoza": (9, 15)}),
]

# Conteos físicos de ejemplo: (sku, código de almacén, cantidad contada). Lo
# esperado es el stock de `INVENTORY`; hay 3 con discrepancia (de menos y de
# más) y 3 que coinciden con el sistema. Los firma el usuario de la marca.
INVENTORY_COUNTS = [
    ("NOR-TSHIRT-M", "los_angeles", 9),
    ("NOR-JACKET-L", "zaragoza", 60),
    ("HP-EARBUD-01", "zaragoza", 15),
    ("HP-CHARGER-65", "los_angeles", 95),
    ("BG-SPEAKER-MINI", "zaragoza", 11),
    ("BG-LIPBALM-4", "los_angeles", 320),
]

# Historial de órdenes: (sku, código de almacén, tipo, unidades, días atrás).
# "in" es una entrada y "out" una salida. Es coherente con el stock de
# `INVENTORY`: aplicado en orden cronológico sobre el stock inicial (el final
# menos lo que sumaron las entradas más lo que restaron las salidas) nunca
# baja de 0 y termina justo en el stock actual. Hay 6 salidas que cruzan el
# mínimo (camiseta LA, sérum LA, auriculares ZGZ, cargador ZGZ, crema solar ZGZ
# y altavoz ZGZ)
# y una (sérum LA, la última) que ya partía por debajo y no lo cruza.
INVENTORY_ORDERS = [
    ("NOR-TSHIRT-M", "los_angeles", "out", 20, 20),
    ("NOR-TSHIRT-M", "los_angeles", "out", 18, 9),
    ("NOR-TSHIRT-M", "zaragoza", "out", 25, 14),
    ("NOR-TSHIRT-M", "zaragoza", "in", 25, 10),
    ("NOR-JACKET-L", "zaragoza", "out", 20, 17),
    ("NOR-JACKET-L", "zaragoza", "in", 40, 8),
    ("NOR-JACKET-L", "los_angeles", "in", 15, 13),
    ("NOR-JACKET-L", "los_angeles", "out", 8, 5),
    ("NOR-SERUM-30", "los_angeles", "in", 40, 21),
    ("NOR-SERUM-30", "los_angeles", "out", 20, 12),
    ("NOR-SERUM-30", "los_angeles", "out", 20, 3),
    ("NOR-SERUM-30", "zaragoza", "out", 30, 16),
    ("NOR-SERUM-30", "zaragoza", "in", 30, 7),
    ("HP-EARBUD-01", "los_angeles", "out", 40, 19),
    ("HP-EARBUD-01", "los_angeles", "in", 80, 11),
    ("HP-EARBUD-01", "zaragoza", "in", 30, 20),
    ("HP-EARBUD-01", "zaragoza", "out", 15, 18),
    ("HP-EARBUD-01", "zaragoza", "out", 27, 6),
    ("HP-CHARGER-65", "los_angeles", "in", 50, 15),
    ("HP-CHARGER-65", "los_angeles", "out", 35, 9),
    ("HP-CHARGER-65", "zaragoza", "out", 25, 18),
    ("HP-CHARGER-65", "zaragoza", "in", 30, 12),
    ("HP-HOODIE-L", "los_angeles", "in", 40, 14),
    ("HP-HOODIE-L", "los_angeles", "out", 30, 6),
    ("BG-LIPBALM-4", "los_angeles", "in", 100, 16),
    ("BG-LIPBALM-4", "los_angeles", "out", 80, 10),
    ("BG-LIPBALM-4", "zaragoza", "out", 30, 12),
    ("BG-LIPBALM-4", "zaragoza", "in", 40, 6),
    ("BG-SUNCREAM-50", "zaragoza", "in", 30, 14),
    ("BG-SUNCREAM-50", "zaragoza", "out", 22, 7),
    ("BG-SPEAKER-MINI", "los_angeles", "in", 35, 11),
    ("BG-SPEAKER-MINI", "los_angeles", "out", 25, 3),
    ("BG-SPEAKER-MINI", "zaragoza", "in", 20, 19),
    ("BG-SPEAKER-MINI", "zaragoza", "out", 10, 15),
    ("BG-SPEAKER-MINI", "zaragoza", "out", 11, 4),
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


def populate_inventory(db, brands: list[Brand]) -> tuple[int, int, int, int, int, int]:
    """Crea los almacenes, los productos, el stock de `INVENTORY`, sus conteos y su historial de órdenes.

    Las tablas deben estar vacías. Debe llamarse con las marcas ya insertadas
    (con `id`) y con sus usuarios añadidos a la sesión: cada producto se
    asocia a su marca por nombre y cada conteo u orden, al usuario de esa marca.
    El stock se crea ya en su valor final: las órdenes de `INVENTORY_ORDERS`
    son solo historial y no lo modifican.

    Args:
        db: Sesión abierta de SQLAlchemy; no hace `commit`.
        brands: Marcas existentes, con su `id` asignado.

    Returns:
        Tupla con el número de almacenes, productos, filas de stock, conteos, órdenes de entrada y órdenes de salida creados.
    """
    brand_ids = {brand.name: brand.id for brand in brands}

    warehouses = {
        code: Warehouse(code=code, name=name, country=country)
        for code, name, country in INVENTORY_WAREHOUSES
    }
    db.add_all(warehouses.values())

    products: list[tuple[Product, dict]] = []
    for brand_name, sku, name, category, stock in INVENTORY:
        products.append(
            (Product(sku=sku, name=name, category=category, brand_id=brand_ids[brand_name]), stock)
        )
    db.add_all(product for product, _ in products)
    db.flush()  # asigna los id de almacenes y productos

    levels = [
        StockLevel(
            product_id=product.id,
            warehouse_id=warehouses[code].id,
            quantity=quantity,
            min_stock=min_stock,
        )
        for product, stock in products
        for code, (quantity, min_stock) in stock.items()
    ]
    db.add_all(levels)

    users_by_brand = {user.brand_id: user for user in db.scalars(select(User))}
    products_by_sku = {product.sku: (product, stock) for product, stock in products}
    counts = []
    for sku, code, counted in INVENTORY_COUNTS:
        product, stock = products_by_sku[sku]
        counts.append(
            InventoryCount(
                product_id=product.id,
                warehouse_id=warehouses[code].id,
                expected_quantity=stock[code][0],
                counted_quantity=counted,
                user_id=users_by_brand[product.brand_id].id,
            )
        )
    db.add_all(counts)

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    inbound, outbound = [], []
    for i, (sku, code, kind, quantity, days_ago) in enumerate(INVENTORY_ORDERS):
        product, _ = products_by_sku[sku]
        order = dict(
            product_id=product.id,
            warehouse_id=warehouses[code].id,
            quantity=quantity,
            user_id=users_by_brand[product.brand_id].id,
            created_at=(now - timedelta(days=days_ago)).replace(hour=8 + i % 10, minute=(i * 7) % 60, second=0, microsecond=0),
        )
        (inbound if kind == "in" else outbound).append(InboundOrder(**order) if kind == "in" else OutboundOrder(**order))
    db.add_all(inbound + outbound)
    return len(warehouses), len(products), len(levels), len(counts), len(inbound), len(outbound)


def seed_inventory() -> None:
    """Vacía y vuelve a poblar solo el inventario (almacenes, productos y stock).

    No toca marcas, usuarios ni envíos: sirve para añadir o reiniciar el
    inventario sin repetir el seed completo. Requiere que las marcas ya existan
    (ejecuta antes el seed completo si la base de datos está vacía).
    """
    Base.metadata.create_all(bind=engine)

    with SessionLocal() as db:
        brands = list(db.scalars(select(Brand)))
        if not brands:
            raise SystemExit("No hay marcas: ejecuta primero `python seed.py`.")

        db.execute(text("TRUNCATE TABLE stock_levels, products, warehouses RESTART IDENTITY CASCADE"))
        warehouses, products, levels, counts, inbound, outbound = populate_inventory(db, brands)
        db.commit()

    print(f"Listo: {warehouses} almacenes, {products} productos, {levels} filas de stock, {counts} conteos, {inbound} entradas y {outbound} salidas.")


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
        db.execute(text("TRUNCATE TABLE stock_levels, products, warehouses, shipments, users, brands, carriers, services RESTART IDENTITY CASCADE"))

        carriers = [Carrier(name=name, country=country) for name, country in CARRIERS]
        brands = [Brand(name=name, country=country) for name, country in BRANDS]
        services = [
            Service(title=title, description=description, sort_order=order)
            for order, (title, description) in enumerate(SERVICES, start=1)
        ]
        db.add_all(carriers + brands + services)
        db.flush()  # asigna los id sin cerrar la transacción

        db.add_all(build_users(brands))
        inventory_counts = populate_inventory(db, brands)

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
        f"{total_shipments} envíos, {inventory_counts[0]} almacenes, "
        f"{inventory_counts[1]} productos, {inventory_counts[2]} filas de stock "
        f"{inventory_counts[3]} conteos, {inventory_counts[4]} entradas y {inventory_counts[5]} salidas."
    )


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "inventory":
        seed_inventory()
    else:
        seed(int(sys.argv[1]) if len(sys.argv) > 1 else 500)
