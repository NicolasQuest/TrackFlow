# Progreso del proyecto

## Estado del repositorio

El repositorio ya no es solo plantilla. Hay un backend FastAPI (`services/`) con Postgres y un modelo de datos, y dos aplicaciones Next.js (`uis/website`, `uis/backoffice`) que muestran datos de ejemplo fijos y aún no consumen la API. El backend solo expone `GET /health`. Rama de trabajo: `feature/caching-optimisation`. El detalle técnico está en `techContext.md`.

## Trabajo registrado en este banco de memoria

- Se sintetizó el contexto de negocio de TrackFlow desde la sección «BRIEFING: Bienvenido a TrackFlow» de `BRIEFING.md`.
- Se revisaron los README raíz y de `uis/` y `services/` para registrar las ubicaciones de producto que prescribe la plantilla.
- Se añadió el entorno Docker Compose (`uis`, `services`, `db`) con Postgres 16 y su volumen.
- Se definió el modelo de datos (`brands`, `carriers`, `users`, `shipments` con enum de estado) y las tablas se crean al arrancar el backend.
- Se creó `services/seed.py` y se verificó con 500 envíos (8 transportistas, 6 marcas); falta probarlo con volúmenes altos.

## Próximos pasos

1. Probar el seed con un volumen alto (decenas de miles de envíos) y anotar el tamaño de las tablas.
2. Añadir el middleware de timing a `main.py` (con `logging.basicConfig`) y medir la línea base.
3. Crear los endpoints: `/kpis`, `/shipments/weekly`, `/shipments` (lista paginada con filtros), `/services` y una escritura (crear o actualizar un envío), y conectar el backoffice a la API.
4. Cachear en FastAPI (TTL en memoria, clave acotada por marca o usuario, invalidación en las escrituras), volver a medir y documentar un endpoint que se decida no cachear.
5. Frontend: Lazy Loading con `next/dynamic` en al menos dos componentes y un `useMemo` sobre un cálculo no trivial.
6. Redactar `CACHING_REPORT.md` con decisiones, mediciones antes y después e intercambios frescura/rendimiento.

## Evidencia consultada

`README.md`, `BRIEFING.md`, `uis/README.md`, `services/README.md`, `docker-compose.yml`, `services/` (`main.py`, `db.py`, `models.py`, `seed.py`, `requirements.txt`), `uis/*/package.json` y el estado de la base de datos tras ejecutar el seed.
