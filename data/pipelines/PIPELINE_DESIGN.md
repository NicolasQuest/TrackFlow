# Diseño del pipeline — TrackFlow

## Fase 1 — Estado actual (Current State)

### 1.1 Qué tengo hoy

**Eventos capturados.** El backoffice registra 13 tipos de evento. Los cuatro primeros son los que alimentan los KPIs de este pipeline:

| `event_type` | Cuándo se dispara | KPI que alimenta |
|---|---|---|
| `inbound_order_created` | Se registra una orden de entrada | Volumen de entrada |
| `outbound_order_created` | Se registra una orden de salida | Throughput de salida y Tasa de discrepancia (denominador) |
| `stock_threshold_triggered` | Una salida deja el stock de un SKU por debajo del mínimo | Frecuencia de quiebre de stock |
| `inventory_discrepancy_detected` | Un conteo físico no coincide con el stock del sistema | Tasa de discrepancia (numerador) |
| `direct_stock_edit_rejected` | Se rechaza un intento de editar el stock directamente | — |
| `inventory_count_registered` | Se registra un conteo físico, con o sin diferencia | — |
| `order_rejected` | La API rechaza una orden | — |
| `login_succeeded` | Un usuario inicia sesión | — |
| `login_failed` | Falla un inicio de sesión | — |
| `session_expired` | La sesión caduca o deja de ser válida | — |
| `page_viewed` | Se abre una sección del backoffice | — |
| `page_load_recorded` | Se mide la carga de una página (Web Vitals) | — |
| `frontend_error_captured` | Ocurre un error no controlado en el navegador | — |

**Dónde se almacenan.** El navegador envía los eventos en lotes a `POST /telemetry/events`. El backend los valida, descarta las propiedades no permitidas y los guarda en la tabla `telemetry_events` de Supabase (`SUPABASE_DB_URL`), con las propiedades de cada evento en la columna `tags` (`jsonb`). Las órdenes, el stock y los conteos están en otra base de datos: el Postgres local (`DATABASE_URL`).

**Qué responde el reporte técnico.** `GET /telemetry/report` da a ingeniería cuatro métricas por día (por defecto, de los últimos 7 días):

| Métrica | Qué responde |
|---|---|
| `events_per_day` | Cuántos eventos se registran |
| `error_rate_by_type` | Qué proporción de los eventos son errores, por tipo de error |
| `auth_failure_rate` | Qué proporción de los inicios de sesión falla |
| `page_load_by_metric` | Cuánto tarda en cargar el backoffice: media de cada Web Vital |

### 1.2 La brecha de negocio

| KPI | Qué mide | Por qué le importa a TrackFlow | ¿Lo responde hoy el reporte técnico? |
|---|---|---|---|
| **Volumen de entrada** | Unidades de mercancía de un cliente que recibió un almacén durante la semana | Muestra la carga entrante por almacén y cliente: la base para planificar capacidad (Ana) | No: `events_per_day` cuenta eventos, no suma las unidades (`quantity`) |
| **Throughput de salida** | Pedidos que preparó y despachó un almacén para un cliente durante la semana | Indica la capacidad de procesamiento: cuánto puede mover un almacén, no solo recibir | No: ninguna métrica separa los pedidos por almacén ni por cliente |
| **Frecuencia de quiebre de stock** | Veces en la semana que el SKU de un cliente en un almacén cayó por debajo del mínimo configurado | Alerta temprana antes de un quiebre visible para el cliente; Miguel la necesita para gestionar expectativas | No: `stock_threshold_triggered` solo suma en el total de eventos del día |
| **Tasa de discrepancia** | Proporción de los pedidos de salida de la semana asociados a una discrepancia de inventario detectada | Mide la precisión del inventario: indica qué combinaciones de almacén y cliente necesitan una auditoría | No: no relaciona las discrepancias con los pedidos de salida |

El reporte técnico dice si el sistema funciona, pero no cómo rinde cada almacén. La pregunta que sigue sin respuesta es: **¿cómo le fue a cada almacén con cada cliente en la última semana?** Hoy los directores la contestan a mano cada domingo por la noche. Los datos ya están en `telemetry_events`; falta un pipeline que los agrupe por almacén, cliente y semana.

## Fase 2 — Diseño del pipeline

### 2.1 Propósito

Producir cada semana el consolidado que alimenta el **Reporte Semanal de Desempeño por Almacén y Cliente** de Thomas (CEO) y Ana (Head of Warehouse Operations), calculando el volumen de entrada, el throughput de salida, la frecuencia de quiebre de stock y la tasa de discrepancia a partir de `inbound_order_created`, `outbound_order_created`, `stock_threshold_triggered` e `inventory_discrepancy_detected`.

| `event_type` | KPI que alimenta |
|---|---|
| `inbound_order_created` | Volumen de entrada |
| `outbound_order_created` | Throughput de salida, Tasa de discrepancia (denominador) |
| `stock_threshold_triggered` | Frecuencia de quiebre de stock |
| `inventory_discrepancy_detected` | Tasa de discrepancia (numerador) |

### 2.2 Formato de extracción

**Tabla origen:** `telemetry_events` (Supabase), en modo solo lectura y filtrada por `inbound_order_created`, `outbound_order_created`, `stock_threshold_triggered` e `inventory_discrepancy_detected`.

**Forma del dato:** cada fila es un evento. Columnas que se extraen:

| Columna | Tipo | Para qué se usa |
|---|---|---|
| `id` | `uuid` | Identifica el evento y evita contarlo dos veces |
| `timestamp` | `timestamptz` | Indica a qué semana pertenece (UTC) |
| `event_type` | `text` | Indica a qué KPI alimenta |
| `tags` | `jsonb` | Contiene las propiedades del evento |

Propiedades que se leen de `tags`:

| Propiedad | Tipo | Para qué se usa |
|---|---|---|
| `warehouse` | texto (`los_angeles` / `zaragoza`) | Agrupar por almacén |
| `client_id` | entero | Agrupar por cliente |
| `quantity` | entero | Sumar las unidades de `inbound_order_created` |

**Tablas de control:** `inbound_orders`, `outbound_orders` e `inventory_counts` (Postgres local), en modo solo lectura. Solo se cuentan sus filas para detectar telemetría perdida; nunca se usan para calcular los KPIs.

**Cadencia de actualización:**

- **Origen:** casi continua. El navegador envía los eventos en lotes: al juntar 20, a los 10 segundos del primero o, con `sendBeacon`, al ocultar la pestaña.
- **Pipeline:** una vez por semana, el lunes a las 05:00 UTC, sobre las 2 últimas semanas cerradas (de lunes a domingo). Deja 5 horas de margen tras el cierre de la semana (00:00 UTC) y el reporte está listo a primera hora en Zaragoza (06:00 en invierno, 07:00 en verano).

### 2.3 Flujo de datos

```mermaid
flowchart TD
    A[("telemetry_events (Supabase)")] --> B

    B["1. EXTRACCIÓN<br/>4 eventos de las 2 últimas semanas cerradas"] --> C1

    subgraph T["2. TRANSFORMACIÓN (pandas)"]
        C1["Limpiar<br/>quitar id repetidos, sacar warehouse, client_id y quantity de tags,<br/>apartar eventos inválidos, obtener week_start"]
        C2["Agrupar<br/>por warehouse, client_id y week_start:<br/>sumar unidades de entrada y contar los otros eventos"]
        C3["Calcular<br/>discrepancy_rate = discrepancias / pedidos de salida<br/>(0 si no hubo pedidos)"]
        C1 --> C2 --> C3
    end

    C3 --> D["3. CARGA<br/>upsert por warehouse, client_id, week_start"]
    D --> E[("reporting.weekly_warehouse_client_performance")]
    E -.->|lectura| F["GET /reporting/weekly-warehouse-client-performance"]
    F -.-> G["Dashboard de Thomas y Ana"]
```

### 2.4 Registros que se actualizan

`telemetry_events` solo inserta: un evento reenviado con el mismo `id` se ignora (`on conflict do nothing`). Lo que puede cambiar es el total de una semana ya publicada, si llega un evento tardío.

Para manejarlo:

1. Cada corrida recalcula completas las 2 últimas semanas cerradas, leyendo de nuevo todos sus eventos. La semana en curso no se calcula porque estaría incompleta. Para corregir una semana más antigua se lanza el pipeline a mano indicando su `week_start`.
2. El resultado se carga con un upsert sobre `unique (warehouse, client_id, week_start)`: si la combinación no existe, se crea la fila; si existe, la reemplaza.
3. No se suman cantidades a lo que ya había porque el número nuevo ya incluye al anterior.

### 2.5 Tablas de destino y endpoints

**Tabla de destino:** `reporting.weekly_warehouse_client_performance`, nueva, en Supabase. Una fila por almacén (`warehouse`), cliente (`client_id`) y semana (`week_start`, el lunes, en UTC).

**Tabla de control:** `reporting.pipeline_runs`, nueva, en Supabase. Una fila por corrida (sección 3.2).

```sql
create schema if not exists reporting;

create table reporting.weekly_warehouse_client_performance (
     id uuid primary key default gen_random_uuid(),
     warehouse text not null,
     client_id text not null,
     week_start date not null,
     inbound_units_count integer not null default 0,
     outbound_orders_count integer not null default 0,
     stockout_events_count integer not null default 0,
     discrepancy_events_count integer not null default 0,
     discrepancy_rate numeric not null default 0,
     computed_at timestamptz not null default now(),
     unique (warehouse, client_id, week_start)
     );

create table reporting.pipeline_runs (
     run_id uuid primary key default gen_random_uuid(),
     started_at timestamptz not null default now(),
     finished_at timestamptz,
     status text not null check (status in ('running', 'completed', 'failed')),
     records_processed integer not null default 0,
     events_missing integer,
     error_message text,
     changes jsonb not null default '[]'
);

-- Solo puede haber una corrida en marcha a la vez.
create unique index one_running_pipeline
     on reporting.pipeline_runs (status)
     where status = 'running';

-- Sin policies: la clave pública no accede; el pipeline entra como `postgres`.
alter table reporting.weekly_warehouse_client_performance enable row level security;
alter table reporting.pipeline_runs enable row level security;
```

Este SQL está en `data/pipelines/reporting_schema.sql` y se ejecuta una sola vez en Supabase.

**Endpoints nuevos en `services/reporting/`:**

| Endpoint | Para qué sirve |
|---|---|
| `GET /reporting/weekly-warehouse-client-performance` | Consultar los KPIs de una semana |
| `GET /reporting/pipeline-runs/latest` | Consultar el estado de la última corrida |
| `POST /reporting/pipeline-runs` | Lanzar el pipeline a mano (`week_start` opcional, para recalcular una semana concreta) |

El pipeline solo lee de `telemetry_events`: no la modifica, y guarda el resultado en `reporting.weekly_warehouse_client_performance`. Tampoco cambia `GET /telemetry/report` ni `services/telemetry/analysis.py`, que siguen sirviendo a ingeniería. Los endpoints nuevos van aparte, en `services/reporting/`.

## Fase 3 — Resiliencia e idempotencia

### 3.1 Estrategia de idempotencia

La carga se hace en una única transacción, apoyada en dos propiedades ACID:

- **Atomicidad:** se guardan todas las filas o ninguna. Un reporte a medias no es claro ni seguro; es preferible mantener los datos anteriores completos.
- **Aislamiento:** quien consulte el reporte durante la carga ve los datos anteriores hasta que termina.

**Segunda corrida después de un fallo en la carga:**

1. Si la carga se corta (por ejemplo, en la fila 7 de 12), la base deshace la transacción y la tabla queda como estaba.
2. La siguiente corrida empieza desde el principio: vuelve a leer y a calcular las 2 últimas semanas cerradas.
3. El upsert crea las filas que no existen y reemplaza las que sí, sin duplicar ni sumar.

Si el fallo ocurre después de guardar, repetir la corrida también es seguro: reemplaza cada fila por el mismo valor. El resultado es igual al de una corrida sin fallos.

### 3.2 Log de ejecución

Cada corrida guarda una fila en `reporting.pipeline_runs`. Se crea al empezar, con estado `running`, y se actualiza al terminar. Se escribe fuera de la transacción de la carga, para que el registro se conserve aunque la carga se deshaga.

| Campo | Tipo | Por qué es necesario para auditar |
|---|---|---|
| `run_id` | `uuid` | Identifica cada corrida y permite saber cuál falló |
| `started_at` | `timestamptz` | Demuestra que la corrida ocurrió y cuándo; si falta la del lunes, el pipeline no se ejecutó |
| `finished_at` | `timestamptz`, nulo si no terminó | Junto con `started_at` da la duración; si sigue vacío mucho después, la corrida se quedó colgada |
| `status` | `text` (`running`, `completed`, `failed`) | Dice si los datos publicados son fiables |
| `records_processed` | `integer` | Eventos leídos; un 0 o una caída brusca revela pérdida de datos aunque no haya error |
| `events_missing` | `integer`, nulo si no se pudo comparar | Órdenes y conteos con discrepancia guardados en Postgres menos sus eventos en `telemetry_events`; si es mayor que 0, se perdió telemetría |
| `error_message` | `text`, nulo si no hubo error | Explica por qué falló sin tener que reproducirlo |
| `changes` | `jsonb`, lista vacía si no cambió nada | Guarda el valor anterior y el nuevo de cada KPI ya publicado que cambió; sin él, el upsert borraría el rastro |

Ejemplo de `changes`:

```json
[
  {
    "warehouse": "zaragoza",
    "client_id": "1",
    "week_start": "2026-07-13",
    "field": "inbound_units_count",
    "before": 400,
    "after": 420
  }
]
```

La función `find_changes` compara los valores guardados con los nuevos antes del upsert; `discrepancy_rate` se compara redondeado a 4 decimales. Una fila que se publica por primera vez no genera cambios. `changes` es el único campo que se escribe dentro de la transacción de la carga, para que un cambio nunca se publique sin su rastro.

## Fase 4 — Mapeo a Prefect

### 4.1 Flow, tasks y states

**Flow principal:** `weekly_warehouse_client_performance_flow`. Ejecuta las tasks en orden y registra el inicio y el final de cada corrida en `reporting.pipeline_runs`. Acepta un `week_start` opcional: sin él procesa las 2 últimas semanas cerradas; con él, solo esa semana. Si la fecha no es lunes, se usa el lunes de su semana; si la semana no ha terminado, se rechaza antes de crear la corrida.

**Ejecución:** el flow está en `data/pipelines/pipeline.py` y la lógica de pandas, en `data/process/weekly_performance.py`. Frecuencia prevista: semanal, los lunes a las 05:00 UTC. Para lanzarlo a mano, desde la raíz del repositorio y con los blocks ya creados (sección 4.2):

```bash
docker compose exec -w /app services python data/pipelines/pipeline.py
```

| Task | Etapa | Qué hace | Reintentos |
|---|---|---|---|
| `extract_inventory_events` | Extracción | Lee de `telemetry_events` los 4 eventos de las semanas a procesar | 3, cada 10 s: puede fallar por un corte de red |
| `count_missing_events` | Control (opcional) | Compara los eventos leídos con las órdenes y conteos de Postgres. Se invoca con `return_state=True`: si esa base no responde, `events_missing` queda nulo y el reporte se publica igual | 3, cada 10 s: puede fallar por un corte de red |
| `transform_weekly_performance` | Transformación | Limpia, agrupa y calcula los KPIs con pandas. Usa caché de 1 hora | No: con los mismos datos daría el mismo fallo |
| `load_weekly_performance` | Carga | Hace el upsert y guarda `changes` en una única transacción | 3, cada 20 s: el upsert permite repetirla sin duplicar |

**Caché de la transformación:** la clave es una huella de los `id` de los eventos leídos. Con los mismos eventos se reutiliza el resultado durante 1 hora; si llega uno nuevo, la clave cambia y se recalcula. No se usa la semana como clave porque un evento tardío quedaría oculto.

**Inicio y final de la corrida:** los registran dos funciones, `start_run` y `finish_run`, cada una en su propia transacción. Antes de crear la fila, `start_run` marca como `failed` la corrida que lleve 15 minutos o más en `running`.

| State | Cuándo ocurre | `status` en `pipeline_runs` |
|---|---|---|
| `Running` | La corrida está en marcha | `running` |
| `Completed` | El reporte se publicó correctamente | `completed` |
| `Failed` | Una task falló y agotó sus reintentos, salvo `count_missing_events`, que es opcional | `failed` |

### 4.2 Blocks

El pipeline lee sus dos conexiones de estos blocks:

| Block | Tipo | Qué guarda |
|---|---|---|
| `trackflow-supabase-db` | `Secret` | La conexión a Supabase (hoy en `SUPABASE_DB_URL`), para leer `telemetry_events` y escribir en `reporting` |
| `trackflow-orders-db` | `Secret` | La conexión al Postgres local (hoy en `DATABASE_URL`), solo para contar órdenes y conteos |

El código carga cada conexión por el nombre de su block, la primera vez que la necesita, así que la contraseña no aparece en el repositorio. Los blocks se crean una vez, y de nuevo si cambia alguna conexión, con un script que toma los valores del `.env`:

```bash
docker compose exec -w /app services python data/pipelines/setup_blocks.py
```

Se conservan en el volumen `prefect_data`. El `.env` sigue siendo necesario para el resto de la API y para ese script.

El horario (lunes a las 05:00 UTC) no es un secreto: se configura en el deployment de Prefect.

## Fase 5 — Integración con la aplicación

Los endpoints viven en `services/reporting/`, separados de `services/telemetry/` y de `GET /telemetry/report`. Solo reciben la petición y llaman a las funciones de `data/pipelines/`: no contienen lógica de ETL. Los tres piden login (401 sin token).

| Endpoint | Para qué | Función o flow de `data/pipelines/` que llama |
|---|---|---|
| `GET /reporting/pipeline-runs/latest` | Consulta de estado | `get_latest_run()`: lee la última fila de `reporting.pipeline_runs` (estado, inicio, fin, registros procesados y error). Si todavía no hay ninguna, responde 404 |
| `POST /reporting/pipeline-runs` | Disparo manual | `trigger_manual_run(week_start)`: comprueba la semana, crea la corrida y devuelve su `run_id`. El endpoint responde 202 con ese `run_id` y después ejecuta `weekly_warehouse_client_performance_flow` en segundo plano, que usa esa misma corrida. Si ya hay una en marcha, responde 409; si la semana no ha terminado, 422. `week_start` es opcional y debe pertenecer a una semana cerrada; se usa el lunes de esa semana |
| `GET /reporting/weekly-warehouse-client-performance` | Consulta de KPIs para el dashboard | `get_weekly_performance(week_start)`: lee `reporting.weekly_warehouse_client_performance` filtrando por semana; sin `week_start`, usa la última calculada. `week_start` tiene que ser el lunes de la semana; si no hay datos, responde 404 |

**Límite conocido:** el reporte incluye a todos los clientes porque es para dirección, y la aplicación todavía no tiene un rol interno. Hoy cualquier usuario con login puede consultarlo, aunque pertenezca a una sola marca. Antes de publicarlo hay que limitarlo a usuarios internos.

## Anexo — Preguntas de diseño

### Idempotencia

1. **Duplicados en el origen:** la clave es `eventId`, que se guarda como `id` en `telemetry_events`. Si el mismo evento llega dos veces, la tabla ignora el segundo (`on conflict do nothing`). Como segunda barrera, la transformación quita los `id` repetidos antes de agrupar. Dos órdenes reales tienen `eventId` distintos, así que se cuentan las dos.
2. **Reintento después de un fallo:** de las 847 filas no queda ninguna. La carga es una única transacción y, por atomicidad, o se guardan las 1.412 o no se guarda nada; mientras tanto, el reporte sigue mostrando los datos anteriores. La siguiente corrida empieza de cero: vuelve a leer y a calcular las 2 últimas semanas cerradas. El resultado es igual al de una corrida limpia porque se recalcula desde los mismos eventos y el upsert crea o reemplaza cada fila según `warehouse`, `client_id` y `week_start`, sin duplicar ni sumar.
3. **Eventos tardíos:** la semana la decide el `timestamp` del evento (cuándo ocurrió), no cuándo llegó. Como cada corrida recalcula las 2 últimas semanas cerradas, el lunes siguiente se vuelve a calcular la semana afectada y el upsert reemplaza el total anterior (400) por el nuevo (420), sin sumarlos. `computed_at` se actualiza en ese mismo upsert, y `changes`, en `pipeline_runs`, conserva el valor anterior y el nuevo. Si el evento llega cuando la semana ya quedó fuera de las 2 últimas, no se pierde: sigue en `telemetry_events` y se recalcula lanzando el pipeline a mano con ese `week_start`.

### Observabilidad

4. **Silencio o ausencia real:** se distinguen tres casos. Si el pipeline no corrió, no hay fila en `pipeline_runs` con `started_at` de ese lunes. Si corrió y no hubo actividad, `records_processed` y `events_missing` son 0. Si hubo actividad pero falló la captura, `events_missing` es mayor que 0, porque las órdenes se guardan en Postgres antes de que el navegador envíe el evento. Límite: se detecta en la corrida semanal, no en el momento.
5. **Trazabilidad de la recolección:** un número del reporte se sigue hacia atrás en tres pasos. (1) La corrida: la fila de `pipeline_runs` cuyo intervalo entre `started_at` y `finished_at` contiene el `computed_at` del dato; su `status` dice si terminó bien. (2) Los eventos: se filtra `telemetry_events` por `event_type`, `warehouse`, `client_id` y la semana del `timestamp`. (3) La orden: el `order_id` de `tags` lleva a `inbound_orders` u `outbound_orders`, y el `count_id`, a `inventory_counts`. Un lote que llega atrasado no crea un pico falso, porque la semana la decide cuándo ocurrió el evento y no cuándo llegó.
6. **Crecimiento o pérdida de datos:** se comparan los eventos con las órdenes y los conteos de Postgres. Si suben los dos y `events_missing` sigue en 0, el negocio crece; si `events_missing` sube, se está perdiendo telemetría; si es negativo, hay eventos de más. En desarrollo, las órdenes creadas por `seed.py` no generan eventos, así que aparecen como perdidas.

### Recuperabilidad

7. **Caída de la base de datos:** primero Prefect reintenta solo la carga, que se puede repetir gracias al upsert. Si se agotan los reintentos, la corrida termina en `failed`, la transacción se deshace y se conserva el último reporte publicado. No se guarda el cálculo intermedio: volver a leer y agrupar 2 semanas de eventos cuesta poco. Se retoma desde el principio, lanzando el pipeline a mano o en la corrida del lunes siguiente. Como `pipeline_runs` también está en Supabase, durante la caída puede que no se consiga escribir `failed`: la fila se queda en `running` sin `finished_at`, y el fallo se ve en Prefect.
8. **Buffer en el frontend:** hoy los eventos esperan en una cola en memoria. Si falla la red, cada lote se reintenta 3 veces y después se descarta. Guardarlos en `localStorage` evitaría esa pérdida, pero en un equipo compartido los eventos de un usuario quedarían en el navegador al alcance del siguiente, y habría que limitar su tamaño y antigüedad. El navegador solo se encargaría de entregarlos; de los duplicados se encarga el servidor, por el `id` del evento. Queda fuera de la v1: sin conexión tampoco se pueden crear órdenes, así que se perderían pocos eventos de los KPIs, y `events_missing` los detecta.
9. **Reintento de transmisión:** el `eventId` se genera una sola vez, al capturar el evento, y se conserva en cada reenvío. Así cumple la función de una `Idempotency-Key`: si el servidor ya lo tenía guardado, lo ignora y responde 200. Para el navegador, un 200 significa «no reenviar», también si el evento ya existía; un 4xx, «no reintentar», porque volvería a fallar; y un 5xx o un fallo de red, «reintentar», hasta 3 veces.

### Transversal

10. **Corridas concurrentes:** solo puede haber una corrida en `running`. Lo garantiza un índice único en `pipeline_runs`, así que aunque dos arranquen a la vez, solo una consigue crear su fila. Si el cron ya está en marcha, el disparo manual se rechaza con un 409; si es al revés, está previsto que el cron espere y reintente (pendiente: hoy esa corrida falla y hay que relanzarla). Para que una corrida caída no bloquee a las siguientes hay un TTL de 15 minutos: si una fila sigue en `running` pasado ese tiempo desde `started_at`, la siguiente corrida la marca como `failed` y continúa. No se borra, para conservar el rastro.
