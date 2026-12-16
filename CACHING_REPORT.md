# CACHING_REPORT — TrackFlow

---

## 1. Línea base de rendimiento

**Cómo se midió:** Docker local (un solo proceso uvicorn, Postgres 16), 500 000 envíos (la marca 1 tiene 83 390), sin caché de aplicación. Mediana de 20 llamadas con `curl` por endpoint. Hay unos ±10 ms de ruido entre series, así que se compara siempre en las mismas condiciones.

| Endpoint | Mediana | Qué hace | Frecuencia (estimada) | Estabilidad |
|---|---:|---|---|---|
| `GET /services` | 2,9 ms | Lee 3 filas | La más alta: cada visita a la web | Casi inmutable |
| `GET /stats` | 15,9 ms | Una sola consulta con `COUNT(*) FILTER` + 3 `COUNT` pequeños | Cada visita a la web (cifras) | Cambia con cada envío, pero poco |
| `GET /kpis` | **36,0 ms** | 4 `COUNT` sobre los envíos de la marca | Cada carga del dashboard | Cambia con cada envío |
| `GET /shipments/weekly` | 15,6 ms | `GROUP BY` de 7 días | Cada carga del dashboard | Solo cambia el día de hoy |
| `GET /shipments` pág. 1 | 17,1 ms | Página + `COUNT` del total | Cada carga y cada cambio de página | Muy volátil |
| `GET /shipments` pág. 3000 | **62,5 ms** | Igual, con `OFFSET` profundo | Poco habitual | Muy volátil |

`POST /shipments` es una escritura: no se cachea, pero **invalida**.

**Lo que ya se ve:**
- Coste y frecuencia no coinciden: `/services` es el más barato y el más pedido; `/kpis` es el más caro.
- En `/shipments`, lo caro no es la página (~0,3 ms según `EXPLAIN ANALYZE`) sino el `COUNT` del total y el `OFFSET` en páginas profundas.
- `/shipments/weekly` ya optimizado en la consulta (de ~722 ms a ~15 ms) antes de plantear ninguna caché.
- `/kpis` admite mejora en la consulta antes de cachear (`COUNT(*) FILTER` y un índice `(brand_id, created_at)`); se medirá aparte para no atribuir a la caché lo que era de la consulta.

---

## 2. Decisiones de frontend

### Lazy Loading (web, `components/lazy.tsx`)
Se difieren `Stats` (sección de cifras) y `MobileMenu` con `next/dynamic`. El archivo es de cliente a propósito: `next/dynamic` solo separa el chunk si se llama desde un Client Component.

| Componente | Por qué se difiere | Compromiso |
|---|---|---|
| `Stats` | Está bajo el pliegue y trae su propia petición, `Intl` y `StatCard` | Su petición sale algo más tarde |
| `MobileMenu` | Solo se usa en móvil y al pulsar el botón | Es pequeño: se difiere por criterio de uso, no de peso |

**Resultado medido (build de producción, JS que referencia el HTML de la home):** con lazy 591,4 KB (gzip 184,8 KB) frente a 585,2 KB (gzip 182,4 KB) sin lazy. **No hay ahorro**: con el SSR activado Next sigue pidiendo los chunks al cargar (en paralelo, `async`) y los componentes pesan pocos KB. Se mantuvo el SSR para no perder el HTML ni el ancla `#cifras`. Rendiría con un componente pesado o con `ssr: false`, a costa de un salto de diseño.

**No se difirió:** `Hero` (su imagen es el LCP), `Services` (se ve al cargar), `Header` y `Contact` (de servidor, no envían JS).

### `useMemo` (backoffice, `ShipmentsSection`)
Hay dos `useMemo` en `ShipmentsSection`:
- **`visible`** filtra por texto y transportista y ordena (peso o destino) las 100 filas de la página. Dependencias: `[rows, query, carrier, sortKey]`.
- **`carriers`** saca los transportistas sin repetir y ordenados (un `Set` y un `sort`) para las opciones del selector. Dependencia: `[rows]`, así que solo se recalcula cuando llegan datos nuevos y no al escribir en el buscador ni al cambiar el orden. Es el más barato de los dos y su ganancia es mínima; se mantiene por coherencia con `visible`.

`rows` usa una constante `NO_ROWS` para no crear un `[]` nuevo en cada render, que invalidaría el memo.

**Medición (React Profiler, dos tomas, con y sin `useMemo`):** el cálculo cuesta menos de 1 ms (tiempo propio de `ShipmentsSection` entre 0,2 y 1,1 ms en ambas) y la diferencia entre tomas está dentro del ruido (mediana 3,6 ms con memo y 4,3 ms sin él, con interacciones distintas). **Hoy no hay mejora medible.** Se mantiene porque es un cálculo derivado que crece con las filas y devuelve una referencia estable mientras no cambian los datos. El coste real está en **montar la tabla** (30-45 ms en los picos; por el cambio de identificador de la fibra, probablemente al volver de un resultado vacío), que `useMemo` no toca.

### Qué no se memoizó
- `React.memo` en `ShipmentsTable`: casi cada render trae un `visible` nuevo, así que no evitaría nada.
- Nada de memoización generalizada: el Profiler mostró un commit por sección al llegar los datos (1-3 ms) frente a ~240-290 ms hasta tener datos. React no es el cuello de botella; lo es la red y la API.

## 3. Decisiones de backend

**Cómo:** `fastapi-cache2` con `InMemoryBackend` (decorador `@cache`), en vez de un `cache.py` propio. Se descartó el propio por mantener menos código; se aceptó la dependencia. La clave por defecto de la librería incluye todos los argumentos, y entre ellos `db` (una sesión distinta en cada petición): nunca habría aciertos. Por eso un `key_builder` propio, `key_without_db`, que arma `namespace + parámetros` sin `db`.

| Endpoint | Coste sin caché → con caché | Frecuencia | TTL | Clave | Invalidación |
|---|---:|---|---:|---|---|
| `GET /kpis?brand_id=N` | 32,1 → 0,6 ms | Cada carga del dashboard | **60 s** | `:kpis:brand_id=N:` | `POST /shipments` borra la de esa marca |
| `GET /stats` | 15,2 → 0,6 ms | Cada visita a la web | **300 s** | `:stats::` | `POST /shipments` (cambia el total) |
| `GET /services` | 1,5 → 0,6 ms | La más alta: cada visita | **3600 s** | `:services::` | Solo TTL: no hay endpoint de escritura |

**Datos privados:** solo `/kpis` es dato de una marca, y lleva `brand_id` en la clave (comprobado: marcas 1 y 2 devuelven valores distintos). `/stats` y `/services` son públicos y globales. `db` nunca entra en la clave. Los errores (p. ej. `404` por marca inexistente) no se cachean. Nota honesta: la API no tiene autenticación y `brand_id` viaja en la URL; en un sistema real saldría de la sesión.

**Invalidación por prefijo:** `FastAPICache.clear` borra todas las claves que empiezan por el texto dado. La clave de `/kpis` termina en `:` para que `brand_id=1` no borre `brand_id=10`. Se invalida **después** del `commit`, no antes: si fuera antes, un `GET` intermedio guardaría un valor viejo.

## 4. Intercambios asumidos (frescura frente a rendimiento)

- **`/kpis`, TTL 60 s.** El panel operativo quiere ver un envío nuevo enseguida, por eso se invalida en el `POST`; el TTL es la red de seguridad. El precio: un `POST` vacía la caché de su marca y la siguiente carga paga los ~32 ms.
- **`/stats`, TTL 300 s.** Es una cifra de marketing y podría haberse dejado solo con TTL (5 minutos de desfase en «500 000 envíos» no importan). Se decidió invalidarla también en cada `POST` para que el dato esté siempre fresco; con muchas escrituras casi nunca tendría acierto, y entonces convendría quitar esa invalidación.
- **`/services`, TTL 3600 s.** Cambia solo por semilla o decisión de negocio, cada pocos meses; una hora de desfase es aceptable. Si se añadiera un endpoint de edición, tendría que vaciar el namespace `services`.
- **Caché del navegador (efecto no buscado).** La librería añade `Cache-Control: max-age=N` y un `ETag` a cada respuesta cacheada, así que el navegador también guarda `/kpis` hasta 60 s sin preguntar al servidor, y vaciar la caché del servidor no llega ahí. Es una segunda caché que no controlamos desde el servidor. **Comprobado en el navegador** (`/kpis?brand_id=1`, caché activada): la primera carga tarda ~25 ms y llega al servidor; una recarga normal tarda ~1 ms y **no genera ninguna línea en el log del servidor**. Al servirse desde la caché del navegador, las cabeceras que se ven son las de la respuesta original (`X-Fastapi-Cache: MISS`), no las de una petición nueva; hay que mirar la columna Size (`(disk cache)`) y el log.

**Límites de la caché en memoria:**
- Es **por proceso**. Con varios workers, cada uno tiene la suya y un `POST` solo invalida la del proceso que lo recibió: habría lecturas viejas. El siguiente paso es Redis.
- Se pierde al reiniciar o recargar uvicorn. Además, el `ETag` usa `hash()` de Python, que cambia entre reinicios.
- **Cache stampede:** si dos peticiones llegan a la vez con la clave vacía, las dos calculan. Aquí es inocuo (mismo resultado).
- Las entradas caducadas se borran al volver a pedirlas, no antes; el número de claves es pequeño (una por marca, más dos).

## 5. Qué no se cacheó y por qué

| Endpoint | Motivo |
|---|---|
| `GET /shipments` (páginas) | Depende de marca, estado, página y tamaño: muchísimas combinaciones, y cada `POST` invalidaría casi todas. 17 ms (62 ms en páginas profundas): el problema ahí es el `COUNT` y el `OFFSET`, que se arregla en la consulta, no con caché |
| `GET /shipments/weekly` | Ya costaba ~15 ms tras optimizar la consulta (de ~722 ms); el día de hoy cambia con cada envío |
| `POST /shipments` | Es una escritura: no se cachea, invalida |
| `GET /health` | Debe reflejar el estado real |

---

## Anexo: antes y después

**Método:** latencia del servidor (middleware de tiempos), mediana de 20 llamadas por endpoint. El «sin caché» se fuerza con `Cache-Control: no-cache` (recalcula de verdad); el «con caché» son aciertos. Mismas condiciones en ambos.

| Endpoint | Sin caché | Con caché | Mejora |
|---|---:|---:|---:|
| `/kpis?brand_id=1` | 32,1 ms | 0,6 ms | ~53× |
| `/stats` | 15,2 ms | 0,6 ms | ~25× |
| `/services` | 1,5 ms | 0,6 ms | ~2,5× |

Los ~0,6 ms son el suelo del propio FastAPI (middleware, serialización), no la base de datos. `/services` apenas gana en absoluto: se cacheó por frecuencia, no por coste. Referencia sin caché: `/shipments/weekly` 9,1 ms y `/shipments` (100 filas) 17,4 ms.

**Frontend:** ver la sección 2 (Profiler y tamaño del JS).

**Evidencia en el navegador (pestaña Network, caché activada):**

- Backoffice: `kpis?brand_id=1` se sirve desde `(disk cache)`; `weekly` y `shipments`, que no tienen caché, van siempre a la red.

  ![Backoffice: /kpis desde la caché del navegador](caching/backoffice-kpis-disk-cache.png)

- Web: `services` y `stats` se sirven desde `(disk cache)`.

  ![Web: /services y /stats desde la caché del navegador](caching/website-stats-services-disk-cache.png)

Cada petición aparece **dos veces** porque en desarrollo React Strict Mode ejecuta los efectos dos veces a propósito; en producción sería una sola. El tiempo que muestra el navegador (11-18 ms desde disco) incluye la lectura y las herramientas de desarrollo, así que no es comparable con los tiempos del servidor de la tabla anterior.

**Invalidación (comprobada con `curl`):** con `/kpis` de las marcas 1 y 2 y `/stats` en `HIT`, un `POST /shipments` (marca 1) devuelve `201`. A continuación, `/kpis?brand_id=1` pasa a `MISS` y `shipments_today` sube de 0 a 1 (dato fresco), `/kpis?brand_id=2` **sigue en `HIT`** (no se borra de más) y `/stats` pasa a `MISS`. Las llamadas siguientes vuelven a `HIT`.
