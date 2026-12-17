# Contexto técnico — TrackFlow

## Estado comprobado del repositorio

El repositorio partió de una plantilla de monorepo y ya contiene aplicaciones ejecutables:

- **Orquestación:** `docker-compose.yml` define tres servicios — `uis` (puertos 3000 y 3001), `services` (backend FastAPI, puerto 8000) y `db` (Postgres 16, puerto 5432, con el volumen `db_data` y healthcheck) — sobre la red `trackflow-network`. `uis/` y `services/` tienen su propio `Dockerfile`. El código de ambos se monta con *bind mount* y se recarga en caliente; solo hay que reconstruir la imagen (`--build`) si cambian `requirements.txt` o el `Dockerfile`. Las credenciales y `DATABASE_URL` están en `.env`, que está en `.gitignore`.
- **Backend (`services/`):** FastAPI con uvicorn. Archivos: `main.py` (app, CORS, middleware de timing, `Base.metadata.create_all` al arrancar y los endpoints), `db.py` (engine, `SessionLocal`, `Base` y la dependencia `get_db()`), `models.py`, `schemas.py` (validación de entrada, p. ej. `ShipmentCreate`), `helpers.py` (utilidades compartidas y serialización), `auth.py` (JWT y contraseñas), `seed.py`, `requirements.txt` (`fastapi`, `uvicorn[standard]`, `sqlalchemy`, `psycopg[binary]`, `faker`, `fastapi-cache2`, `jinja2`, `pyjwt`, `pwdlib[argon2]`) y `Dockerfile` (Python 3.12). Endpoints públicos: `GET /health`, `POST /auth/login` (devuelve `access_token`, `token_type` y `expires_in`), `GET /services` y `GET /stats`. Endpoints privados (exigen `Authorization: Bearer <token>`; sin token válido responden 401): `GET /kpis`, `GET /shipments/weekly` (últimos 7 días, con ceros), `GET /shipments?status&page&page_size` (paginado, devuelve `items`, `total`, `page`, `page_size`) y `POST /shipments` (201, valida el transportista). Lo privado se acota por la marca del usuario autenticado: sale del token (`get_current_brand_id`), nunca de un parámetro de la petición.
- **Frontend (`uis/website` y `uis/backoffice`):** dos aplicaciones Next.js 16.5.1 con React 19.3.1 y Tailwind 4.3.3. Piden los datos **en el servidor** con Server Components asíncronos (`async/await`), usando la URL privada `API_URL`; cada app tiene su `lib/api.ts` (`apiGet` y una función por endpoint). Cada sección va envuelta en `Suspense` con `Spinner` como `fallback` y muestra un aviso si la petición falla. La web usa `/services` y `/stats` (públicos). El backoffice exige sesión: `app/actions/auth.ts` (Server Actions `login` y `logout`), `lib/session.ts` (nombre de la cookie y comprobación de caducidad del token) y `proxy.ts` (redirige a `/login` si no hay cookie o el token caducó); `apiGet` envía el token como `Authorization: Bearer`. No quedan datos de ejemplo.

El `package.json` raíz incluye ESLint como herramienta de desarrollo (`eslint` `^10.16.0`) junto con `globals` (`^17.15.0`), `typescript-eslint` (`^8.74.0`) y `@eslint-react/eslint-plugin` (`^5.30.7`). La configuración raíz `eslint.config.mjs` usa la configuración plana de ESLint: aplica globals de navegador a archivos JS/JSX/TS/TSX, y activa las configuraciones recomendadas de `typescript-eslint` y del plugin ESLint React. No declara un script `lint`; el script `test` es el placeholder de npm que falla intencionalmente. No hay workflows de CI en `.github/workflows/`.

El paquete `packages/shared/package.json` declara `@repo/shared-types`, versión `0.0.1`, con `main` y `types` apuntando a `index.ts`, y sin scripts. Existe además `packages/shared/types/index.ts`. Otros elementos técnicos visibles: `.devcontainer/devcontainer.json` y `agents/_template/agent.py`. El script `skills/data-analysis/scripts/pandas_clean.py` es parte de una skill, no del backend.

## Modelo de datos actual

Definido en `services/models.py` con SQLAlchemy 2.0 (estilo declarativo, `Mapped`/`mapped_column`):

- `brands` (marcas cliente: `name` único, `country`), `carriers` (los 8 transportistas: `name` único, `country`) y `users` (`username` único, `email`, `hashed_password` con argon2 y `brand_id`, clave foránea indexada hacia `brands`: cada usuario pertenece a una marca).
- `services` (catálogo público: `title` único, `description`, `sort_order`).
- `shipments`: `tracking_number` único, `status` (enum de Postgres `order_status_enum`: `pendiente`, `enviado`, `entregado`, `incidencia`), `origin`, `destination`, `weight_kg`, `created_at`, `promised_at`, `delivered_at` (nulo mientras no se entrega) y las claves foráneas `brand_id` (indexada) y `carrier_id`.
- `seed.py` vacía y vuelve a poblar `carriers`, `brands`, `services`, `users` (uno por marca, con la contraseña de `SEED_USER_PASSWORD`) y `shipments` con datos ficticios reproducibles (semilla fija; volumen configurable por argumento, p. ej. `docker compose exec services python seed.py 500`).

## Destino del código de producto

Documentado en el `README.md` raíz, `uis/README.md` y `services/README.md`:

- `uis/website/`: sitio público de TrackFlow; el contenido y la marca deben alinearse con el briefing.
- `uis/backoffice/`: frontend de la aplicación interna (operaciones y gestión).
- `services/`: API centralizada FastAPI. El README raíz recomienda routers/módulos por dominio y extraer workers solo cuando realmente necesiten ejecutarse por separado.

Los README de `uis/` y `services/` indican que cada aplicación o servicio debe incluir documentación técnica y funcional, con la tecnología usada y cómo ejecutarlo.

## Decisiones y restricciones

- SQLAlchemy síncrono con `psycopg` (endpoints `def`, no `async def`). Las tablas se crean con `create_all` y **no se usa Alembic por ahora**: `create_all` no modifica tablas existentes, así que un cambio de columnas exige recrearlas.
- Las llamadas a la API se hacen **desde el servidor de Next** (Server Components), no desde el navegador. El navegador no necesita CORS (`CORSMiddleware` sigue leyendo `CORS_ORIGINS` por si se llama desde un cliente). La web no tiene plan B si la API cae: muestra un mensaje de error.
- Autenticación: `POST /auth/login` valida usuario y contraseña y devuelve un JWT (HS256, claims `sub`, `brand_id`, `jti`, `iat`, `exp`, firmado con `JWT_SECRET`, de al menos 32 caracteres; caduca a los `JWT_EXPIRE_MINUTES`). El backoffice lo guarda en una cookie `httpOnly` (`session`, `sameSite=lax`, `secure` en producción) que solo leen los Server Components; el token no es accesible desde JavaScript del navegador. `proxy.ts` solo hace una comprobación optimista (cookie presente y no caducada); la validación real la hace FastAPI, y ante un 401 `apiGet` redirige a `/login`. El token no se puede revocar antes de que caduque.
- Variables de entorno (solo nombres; plantilla en `.env.example`): `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `CORS_ORIGINS`, `JWT_SECRET`, `JWT_EXPIRE_MINUTES`, `SEED_USER_PASSWORD`, `API_URL` (la usan las apps en el servidor) y `NEXT_PUBLIC_API_URL`. Tras cambiar `.env` hay que recrear el contenedor afectado (`docker compose up -d --force-recreate`).
- Caché en dos niveles: FastAPI cachea en memoria (`fastapi-cache2`, con invalidación al crear un envío) y Next cachea los datos públicos de la web con `revalidate` (`/services` 1 h, `/stats` 5 min); en el backoffice los datos privados no se cachean en Next (`no-store`). Alcance actual: el refactor a Server Components y autenticación, previo al plan de telemetría. El agente de Experiencia del Cliente del briefing queda en pausa.
- No declarar un stack como existente hasta comprobarlo en los manifiestos y la configuración reales.
- No tratar `@repo/shared-types` como workspace: el repositorio no configura workspaces en raíz.
- Mantener las interfaces bajo `uis/` y APIs/workers bajo `services/`; no crear un árbol paralelo de producto.

## Fuentes

`docker-compose.yml`, `services/` (`main.py`, `db.py`, `models.py`, `schemas.py`, `helpers.py`, `seed.py`, `requirements.txt`), `services/auth.py`, `uis/*/lib`, `uis/backoffice/app/actions`, `uis/backoffice/proxy.ts`, `.env` (solo los nombres de variables), `uis/website/package.json`, `uis/backoffice/package.json`, `.gitignore`, `README.md`, `uis/README.md`, `services/README.md`, `package.json`, `eslint.config.mjs`, `packages/shared/package.json`, `packages/shared/types/index.ts` y `.devcontainer/devcontainer.json`.
