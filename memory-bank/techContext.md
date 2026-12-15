# Contexto técnico — TrackFlow

## Estado comprobado del repositorio

El repositorio partió de una plantilla de monorepo y ya contiene aplicaciones ejecutables:

- **Orquestación:** `docker-compose.yml` define tres servicios — `uis` (puertos 3000 y 3001), `services` (backend FastAPI, puerto 8000) y `db` (Postgres 16, puerto 5432, con el volumen `db_data` y healthcheck) — sobre la red `trackflow-network`. `uis/` y `services/` tienen su propio `Dockerfile`. El código de ambos se monta con *bind mount* y se recarga en caliente; solo hay que reconstruir la imagen (`--build`) si cambian `requirements.txt` o el `Dockerfile`. Las credenciales y `DATABASE_URL` están en `.env`, que está en `.gitignore`.
- **Backend (`services/`):** FastAPI con uvicorn. Archivos: `main.py` (app, CORS, middleware de timing, `Base.metadata.create_all` al arrancar y los endpoints), `db.py` (engine, `SessionLocal`, `Base` y la dependencia `get_db()`), `models.py`, `schemas.py` (validación de entrada, p. ej. `ShipmentCreate`), `helpers.py` (utilidades compartidas y serialización), `seed.py`, `requirements.txt` (`fastapi`, `uvicorn[standard]`, `sqlalchemy`, `psycopg[binary]`, `faker`) y `Dockerfile` (Python 3.12). Endpoints: `GET /health`, `GET /kpis?brand_id`, `GET /shipments/weekly?brand_id` (últimos 7 días, con ceros), `GET /shipments?brand_id&status&page&page_size` (paginado, devuelve `items`, `total`, `page`, `page_size`), `POST /shipments` (201, valida marca y transportista) y `GET /services` (público, sin marca). Todo lo privado se acota por `brand_id`.
- **Frontend (`uis/website` y `uis/backoffice`):** dos aplicaciones Next.js 16.5.1 con React 19.3.1 y Tailwind 4.3.3. Consumen la API desde el navegador con `NEXT_PUBLIC_API_URL`: cada app tiene su `hooks/useApi.ts` (hook genérico con carga, error y cancelación), su `lib/api.ts` (`apiGet` y una función por endpoint) y componentes de cliente con `Spinner` y mensaje de error. El backoffice usa `/kpis`, `/shipments/weekly` y `/shipments` con `brandId` fijo en 1; la web usa `/services`. No quedan datos de ejemplo.

El `package.json` raíz incluye ESLint como herramienta de desarrollo (`eslint` `^10.16.0`) junto con `globals` (`^17.15.0`), `typescript-eslint` (`^8.74.0`) y `@eslint-react/eslint-plugin` (`^5.30.7`). La configuración raíz `eslint.config.mjs` usa la configuración plana de ESLint: aplica globals de navegador a archivos JS/JSX/TS/TSX, y activa las configuraciones recomendadas de `typescript-eslint` y del plugin ESLint React. No declara un script `lint`; el script `test` es el placeholder de npm que falla intencionalmente. No hay workflows de CI en `.github/workflows/`.

El paquete `packages/shared/package.json` declara `@repo/shared-types`, versión `0.0.1`, con `main` y `types` apuntando a `index.ts`, y sin scripts. Existe además `packages/shared/types/index.ts`. Otros elementos técnicos visibles: `.devcontainer/devcontainer.json` y `agents/_template/agent.py`. El script `skills/data-analysis/scripts/pandas_clean.py` es parte de una skill, no del backend.

## Modelo de datos actual

Definido en `services/models.py` con SQLAlchemy 2.0 (estilo declarativo, `Mapped`/`mapped_column`):

- `brands` (marcas cliente: `name` único, `country`), `carriers` (los 8 transportistas: `name` único, `country`) y `users` (`username`, `email`, `hashed_password`; aún sin relación con marcas).
- `services` (catálogo público: `title` único, `description`, `sort_order`).
- `shipments`: `tracking_number` único, `status` (enum de Postgres `order_status_enum`: `pendiente`, `enviado`, `entregado`, `incidencia`), `origin`, `destination`, `weight_kg`, `created_at`, `promised_at`, `delivered_at` (nulo mientras no se entrega) y las claves foráneas `brand_id` (indexada) y `carrier_id`.
- `seed.py` vacía y vuelve a poblar `carriers`, `brands`, `services` y `shipments` con datos ficticios reproducibles (semilla fija; volumen configurable por argumento, p. ej. `docker compose exec services python seed.py 500`).

## Destino del código de producto

Documentado en el `README.md` raíz, `uis/README.md` y `services/README.md`:

- `uis/website/`: sitio público de TrackFlow; el contenido y la marca deben alinearse con el briefing.
- `uis/backoffice/`: frontend de la aplicación interna (operaciones y gestión).
- `services/`: API centralizada FastAPI. El README raíz recomienda routers/módulos por dominio y extraer workers solo cuando realmente necesiten ejecutarse por separado.

Los README de `uis/` y `services/` indican que cada aplicación o servicio debe incluir documentación técnica y funcional, con la tecnología usada y cómo ejecutarlo.

## Decisiones y restricciones

- SQLAlchemy síncrono con `psycopg` (endpoints `def`, no `async def`). Las tablas se crean con `create_all` y **no se usa Alembic por ahora**: `create_all` no modifica tablas existentes, así que un cambio de columnas exige recrearlas.
- Las llamadas a la API se hacen desde el navegador (con CORS: `CORSMiddleware` lee los orígenes de `CORS_ORIGINS`), no desde el servidor de Next. Más adelante un proxy (Caddy) podría hacerlas del mismo origen.
- `useApi` está duplicado a propósito en las dos apps: el repositorio no tiene workspaces. La web no tiene plan B si la API cae: muestra un mensaje de error.
- Variables de entorno (solo nombres): `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `CORS_ORIGINS` y `NEXT_PUBLIC_API_URL`. `API_URL` ya no la usa ninguna app.
- Alcance actual: el ejercicio de caching (rama `feature/caching-optimisation`). La caché irá en FastAPI; no se usará la caché de Next.js. El agente de Experiencia del Cliente del briefing queda en pausa.
- No declarar un stack como existente hasta comprobarlo en los manifiestos y la configuración reales.
- No tratar `@repo/shared-types` como workspace: el repositorio no configura workspaces en raíz.
- Mantener las interfaces bajo `uis/` y APIs/workers bajo `services/`; no crear un árbol paralelo de producto.

## Fuentes

`docker-compose.yml`, `services/` (`main.py`, `db.py`, `models.py`, `schemas.py`, `helpers.py`, `seed.py`, `requirements.txt`), `uis/*/hooks`, `uis/*/lib`, `.env` (solo los nombres de variables), `uis/website/package.json`, `uis/backoffice/package.json`, `.gitignore`, `README.md`, `uis/README.md`, `services/README.md`, `package.json`, `eslint.config.mjs`, `packages/shared/package.json`, `packages/shared/types/index.ts` y `.devcontainer/devcontainer.json`.
