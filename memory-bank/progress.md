# Progreso del proyecto

## Estado del repositorio

El repositorio ya no es solo plantilla. El backend FastAPI (`services/`) con Postgres expone nueve rutas (`GET /health`, `/services` y `/stats`, públicas; `POST /auth/login`; y `GET /kpis`, `/shipments/weekly`, `/shipments` y `POST /shipments`, que exigen JWT) con middleware de timing y CORS. Las dos aplicaciones Next.js piden los datos en el servidor (Server Components): el backoffice, con sesión obligatoria, muestra KPIs, gráfico semanal y últimos envíos de la marca del usuario, y la web carga servicios y estadísticas. Ya no hay datos de ejemplo fijos en el front. Rama de trabajo: `feature/caching-optimisation`. El detalle técnico está en `techContext.md`.

## Trabajo registrado en este banco de memoria

- Se sintetizó el contexto de negocio de TrackFlow desde la sección «BRIEFING: Bienvenido a TrackFlow» de `BRIEFING.md`.
- Se revisaron los README raíz y de `uis/` y `services/` para registrar las ubicaciones de producto que prescribe la plantilla.
- Se añadió el entorno Docker Compose (`uis`, `services`, `db`) con Postgres 16 y su volumen.
- Se definió el modelo de datos (`brands`, `carriers`, `users`, `shipments` con enum de estado) y las tablas se crean al arrancar el backend.
- Se creó `services/seed.py` y se verificó con 500 000 envíos (8 transportistas, 6 marcas, 3 servicios; ~28 s, tabla de ~116 MB).
- Se crearon los endpoints con paginación, filtros y validación (`schemas.py`, `helpers.py`) y el middleware de timing.
- Línea base medida con 500 000 envíos (marca 1, mediana de 20 llamadas): `/kpis` ~39 ms, `/shipments/weekly` ~10 ms, `/shipments` 17 ms (página 1) a 41 ms (páginas profundas), `/services` ~1 ms.
- CORS con `CORSMiddleware` y orígenes en la variable `CORS_ORIGINS`.
- Frontend: capa `lib/api.ts`, secciones con carga y error, y eliminación de los datos de ejemplo (`lib/data.ts`) en ambas apps. Inicialmente se hizo con un hook cliente `useApi`, que después se eliminó al pasar a Server Components.
- Refactor a Server Components: `Stats` y `Services` (web) y `KpiSection`, `WeeklySection` y `ShipmentsData` (backoffice) piden los datos en el servidor con `async/await` y `Suspense`; `ShipmentsSection` sigue siendo Client Component y recibe los datos por props. La web cachea con `revalidate` en Next.
- Autenticación con JWT: `users` con `brand_id` y un usuario por marca en el seed (`SEED_USER_PASSWORD`); `services/auth.py` (argon2, HS256, `get_current_user` y `get_current_brand_id`); `POST /auth/login`; endpoints privados acotados por la marca del token (ya no hay `brand_id` en la URL ni en `ShipmentCreate`). En el backoffice: Server Actions `login` y `logout`, cookie `httpOnly`, `proxy.ts` y redirección a `/login` ante un 401. Probado con dos usuarios de marcas distintas. Se añadió `.env.example`.

## Próximos pasos

0. Redactar el plan de telemetría (Markdown y `event-schemas.json`): `userId` ← `sub`, `sessionId` ← `jti`, tenant ← `brand_id`. Pendiente de endurecer el login: limitar intentos fallidos y servir con HTTPS en producción.
1. Medir con uso real (dashboard abierto: logs de timing, pestaña Network y Profiler de React; en desarrollo Strict Mode duplica las peticiones) y ajustar consultas e índices: unir las consultas de `/kpis`, índices `(brand_id, created_at)` y `(brand_id, status)`, y contar el total de la lista sin el `join`. Medir antes y después de cada cambio.
2. Cachear en FastAPI (TTL en memoria, clave acotada por marca, invalidación en `POST /shipments`, `Cache-Control` en `/services`), volver a medir y documentar un endpoint que se decida no cachear.
3. Frontend: Lazy Loading con `next/dynamic` en al menos dos componentes y un `useMemo` sobre un cálculo no trivial (por ejemplo, filtrar u ordenar la tabla de envíos, que hoy solo muestra la página 1).
4. Redactar `CACHING_REPORT.md` con decisiones, mediciones antes y después e intercambios frescura/rendimiento.

## Evidencia consultada

`README.md`, `BRIEFING.md`, `uis/README.md`, `services/README.md`, `docker-compose.yml`, `services/` (`main.py`, `db.py`, `models.py`, `schemas.py`, `helpers.py`, `seed.py`, `requirements.txt`), `uis/*/package.json`, `uis/*/lib`, `uis/backoffice/app/actions`, `uis/backoffice/proxy.ts`, `services/auth.py`, las mediciones de timing y el estado de la base de datos tras ejecutar el seed.
