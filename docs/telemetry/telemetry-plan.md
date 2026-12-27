# Plan de Telemetría — TrackFlow

## Fase 1 — Catálogo de oportunidades de datos

### Oportunidades identificadas (resumen)

**Obligatorias (BRIEFING)**

1. `inbound_order_created` — se registra una orden de entrada.

2. `outbound_order_created` — se registra una orden de salida.

3. `stock_threshold_triggered` — una salida deja el stock de un SKU por debajo del mínimo.

4. `direct_stock_edit_rejected` — alguien intenta editar el stock directamente y el sistema lo rechaza.

5. `inventory_discrepancy_detected` — un conteo físico no coincide con el stock del sistema.

**Inventario (oportunidades)**

6. `inventory_count_registered` — cada conteo físico, con o sin discrepancia.

7. `order_rejected` — la API rechaza una orden (SKU o almacén inexistente, falta de stock, datos inválidos).

8. `order_form_validation_failed` — el formulario de órdenes rechaza los datos antes de llamar a la API.

**Autenticación**

9. `login_succeeded` — acceso correcto.

10. `login_failed` — intento con credenciales erróneas.

11. `session_expired` — la sesión caduca o deja de ser válida.

12. `logout_completed` — cierre de sesión.

**Rendimiento**

13. `api_latency_recorded` — tiempo de respuesta de cada endpoint.

14. `page_load_recorded` — tiempo de carga de cada sección del backoffice.

**Errores**

15. `api_error_recorded` — respuestas 4xx y 5xx por endpoint (los rechazos de órdenes los cubre la 7).

16. `frontend_error_captured` — excepciones del navegador que nadie reporta.

**Navegación**

17. `page_viewed` — qué secciones visitan los operadores.

18. `form_abandoned` — formularios que se empiezan y no se envían.

---

### 1.1 Métricas obligatorias

Vienen del BRIEFING: la hipótesis y la decisión son las suyas. Los datos mínimos de `properties` son siempre `warehouse`, `client_id`, `product_id`, `product_category`, `quantity` (`product_id` es el SKU y `client_id` es la marca dueña del producto). Donde hace falta algún dato más para que el evento responda a su hipótesis, va aparte como adicional.

#### 1. `inbound_order_created`

- **Grupo:** obligatorio
- **Categoría:** negocio/inventario
- **Qué es / cuándo se dispara:** Un almacén registra la recepción de mercancía de un cliente: `POST /inbound-orders` guarda la orden y suma unidades al stock.
- **Datos mínimos (BRIEFING):** `warehouse`, `client_id`, `product_id`, `product_category`, `quantity`.
- **Datos adicionales:** `order_id` (para trazar la orden).
- **Frase:** Capturamos `inbound_order_created` porque necesitamos saber cuánto volumen entra, por cliente y por almacén, lo que nos permite tomar la decisión de planificar la capacidad de almacén y el personal según el volumen entrante.
- **Quién decide:** Ana (almacén).

#### 2. `outbound_order_created`

- **Grupo:** obligatorio
- **Categoría:** negocio/inventario
- **Qué es / cuándo se dispara:** Un almacén completa el despacho de un pedido: `POST /outbound-orders` guarda la orden y resta unidades al stock.
- **Datos mínimos (BRIEFING):** `warehouse`, `client_id`, `product_id`, `product_category`, `quantity`.
- **Datos adicionales:** `order_id`.
- **Frase:** Capturamos `outbound_order_created` porque necesitamos saber cuántos pedidos se procesan, por cliente y almacén, y a qué ritmo, lo que nos permite tomar la decisión de detectar cuellos de botella operativos antes de que afecten el SLA de entrega.
- **Quién decide:** Ana (almacén).

#### 3. `stock_threshold_triggered`

- **Grupo:** obligatorio
- **Categoría:** negocio/inventario
- **Qué es / cuándo se dispara:** El stock de un SKU cae por debajo del mínimo configurado para ese cliente. Ocurre dentro de `POST /outbound-orders`, solo cuando la salida cruza el mínimo (antes estaba en el mínimo o por encima y después queda por debajo), no en cada salida de un SKU que ya estaba bajo.
- **Datos mínimos (BRIEFING):** `warehouse`, `client_id`, `product_id`, `product_category`, `quantity` (aquí `quantity` son las unidades de la salida que cruzó el mínimo).
- **Datos adicionales:** `new_quantity` (stock resultante) y `min_stock`.
- **Frase:** Capturamos `stock_threshold_triggered` porque necesitamos saber con qué frecuencia un cliente se queda sin stock disponible de un SKU, lo que nos permite tomar la decisión de alertar al cliente y al equipo comercial antes de un quiebre de stock.
- **Quién decide:** Miguel (comercial).

#### 4. `direct_stock_edit_rejected`

- **Grupo:** obligatorio
- **Categoría:** negocio/inventario
- **Qué es / cuándo se dispara:** Un usuario intenta modificar el stock directamente, fuera de una orden, y el sistema lo rechaza: `PATCH /inventory/{sku}/stock` responde siempre 409 (el SKU debe ser de su marca).
- **Datos mínimos (BRIEFING):** `warehouse`, `client_id`, `product_id`, `product_category`, `quantity` (aquí `quantity` es el valor que intentó fijar).
- **Datos adicionales:** ninguno.
- **Frase:** Capturamos `direct_stock_edit_rejected` porque necesitamos saber si el personal de almacén intenta saltarse el control de trazabilidad, lo que nos permite tomar la decisión de reforzar la capacitación o los permisos en el almacén donde esto ocurre con más frecuencia.
- **Quién decide:** Operaciones de almacén (el BRIEFING no nombra a nadie).

#### 5. `inventory_discrepancy_detected`

- **Grupo:** obligatorio
- **Categoría:** negocio/inventario
- **Qué es / cuándo se dispara:** Un conteo físico detecta una diferencia entre el stock del sistema y el real: `POST /inventory/counts` guarda un conteo cuya diferencia no es 0.
- **Datos mínimos (BRIEFING):** `warehouse`, `client_id`, `product_id`, `product_category`, `quantity` (aquí `quantity` es la diferencia, contado menos esperado).
- **Datos adicionales:** `count_id` (para trazar el conteo), `expected_quantity` y `counted_quantity`.
- **Frase:** Capturamos `inventory_discrepancy_detected` porque necesitamos saber en qué SKUs y almacenes ocurren más discrepancias, lo que nos permite tomar la decisión de priorizar auditorías de inventario en los SKUs con mayor tasa de discrepancia.
- **Quién decide:** Ana (almacén).

### 1.2 Mapa del flujo de inventario

Recorrido de un usuario autenticado desde que entra al backoffice hasta que completa una orden de entrada o de salida, más el conteo físico y el intento de edición directa. Cada fila indica dónde se puede capturar un dato y a qué evento corresponde (el número es el de la lista de oportunidades).

| # | Momento del flujo | Dónde ocurre | Evento | Grupo |
|---|---|---|---|---|
| 1 | Entra con su usuario | `POST /auth/login` | 9 `login_succeeded`, 10 `login_failed` | oportunidad identificada |
| 2 | Abre `/inventory` | Servidor de Next + `GET /inventory` | 14 `page_load_recorded`, 17 `page_viewed` | oportunidad identificada |
| 3 | Envía el formulario de orden y el front rechaza los datos | `createOrder` (Server Action) | 8 `order_form_validation_failed` | oportunidad identificada |
| 4 | La API rechaza la orden (SKU o almacén inexistente, falta de stock, datos inválidos) | `POST /inbound-orders`, `POST /outbound-orders` (404, 409, 422) | 7 `order_rejected` | oportunidad identificada |
| 5 | Se crea una orden de entrada | `POST /inbound-orders` | 1 `inbound_order_created` | obligatorio |
| 6 | Se crea una orden de salida | `POST /outbound-orders` | 2 `outbound_order_created` | obligatorio |
| 7 | La salida deja el stock bajo el mínimo | Dentro de `POST /outbound-orders` | 3 `stock_threshold_triggered` | obligatorio |
| 8 | Registra un conteo físico | `POST /inventory/counts` | 6 `inventory_count_registered` | oportunidad identificada |
| 9 | El conteo no coincide con el sistema | Dentro de `POST /inventory/counts` | 5 `inventory_discrepancy_detected` | obligatorio |
| 10 | Intenta editar el stock directamente | `PATCH /inventory/{sku}/stock` (siempre 409) | 4 `direct_stock_edit_rejected` | obligatorio |

Las fichas de los eventos 1 a 5 están en el apartado 1.1 y las de los eventos 9, 10, 14 y 17 en el 1.3. Aquí van las de los que nacen en el flujo de inventario y no son obligatorios.

#### 6. `inventory_count_registered`

- **Grupo:** oportunidad identificada
- **Categoría:** negocio/inventario
- **Qué es / cuándo se dispara:** Se registra un conteo físico, con o sin diferencia: `POST /inventory/counts` guarda el conteo, lo compara con el stock del sistema y no modifica el stock.
- **Datos mínimos (BRIEFING):** `warehouse`, `client_id`, `product_id`, `product_category`, `quantity` (aquí `quantity` es la diferencia, contado menos esperado; es 0 si coincide).
- **Datos adicionales:** `count_id`, `expected_quantity`, `counted_quantity` y `discrepancy` (verdadero o falso).
- **Frase:** Capturamos `inventory_count_registered` porque necesitamos saber cuántos conteos se realizan por SKU y almacén y en cuántos se detecta una diferencia, lo que nos permite tomar la decisión de calcular la tasa de discrepancia y priorizar las auditorías de inventario en los SKUs y almacenes donde más falla el sistema.
- **Quién decide:** Ana (almacén).

#### 7. `order_rejected`

- **Grupo:** oportunidad identificada
- **Categoría:** negocio/inventario
- **Qué es / cuándo se dispara:** La API rechaza una orden de entrada o de salida y no la guarda: `POST /inbound-orders` o `POST /outbound-orders` responden 404 (SKU o almacén inexistente, o sin stock en ese almacén), 409 (stock insuficiente en una salida) o 422 (datos inválidos).
- **Datos mínimos (BRIEFING):** `warehouse`, `client_id`, `product_id`, `product_category`, `quantity` (aquí `quantity` son las unidades que se intentaron mover). Si el rechazo es porque el SKU o el almacén no existen, los datos que dependen de ellos no se conocen y llegan vacíos.
- **Datos adicionales:** `order_type` (entrada o salida), `reason` (SKU no encontrado, almacén no encontrado, sin fila de stock, stock insuficiente o datos inválidos), `status_code` y, solo en el 409, `available_quantity` (stock disponible en ese momento).
- **Frase:** Capturamos `order_rejected` porque necesitamos saber cuántas órdenes se rechazan, por qué motivo, y en qué clientes, SKUs y almacenes, lo que nos permite tomar la decisión de corregir lo que confunde a los operadores (formularios, datos) y de reponer antes el stock de los SKUs donde más salidas se quedan sin poder servirse.
- **Quién decide:** Ana (almacén) | Miguel (comercial) para las salidas sin stock suficiente.

#### 8. `order_form_validation_failed`

- **Grupo:** oportunidad identificada
- **Categoría:** errores
- **Qué es / cuándo se dispara:** El formulario de órdenes rechaza los datos antes de llamar a la API: la Server Action `createOrder` devuelve "Datos inválidos" porque el tipo de movimiento no es entrada ni salida, falta el SKU, el almacén o la cantidad, o la cantidad no es un entero. No incluye los rechazos de la API (eso es `order_rejected`).
- **Datos mínimos (BRIEFING):** `warehouse`, `client_id`, `product_id`, `product_category`, `quantity`. En este punto solo se conoce lo que el usuario envió: `warehouse` y `product_id` pueden estar vacíos o ser inválidos, `quantity` solo se incluye si es un número, y `client_id` y `product_category` no se conocen todavía (se rellenan desde la sesión o quedan vacíos).
- **Datos adicionales:** `order_type` (entrada, salida o inválido) e `invalid_fields` (lista de campos que fallaron: tipo, SKU, almacén o cantidad).
- **Frase:** Capturamos `order_form_validation_failed` porque necesitamos saber con qué frecuencia y en qué campos falla la validación del formulario, lo que nos permite tomar la decisión de corregir la validación o el diseño del formulario cuando deja pasar datos que el servidor rechaza, o de investigar si hay envíos manipulados.
- **Quién decide:** equipo técnico (frontend).
- **Estado:** descartado en esta iteración: el formulario ya valida en el navegador y lo que importa de los rechazos lo cubre `order_rejected` (ver 3.3).

### 1.3 Otras secciones del backoffice

Autenticación, rendimiento, errores y navegación: partes del backoffice que no son el flujo de inventario y que también aportan datos. Los puntos 1 y 2 del mapa (acceso y carga de `/inventory`) enlazan con los eventos 9, 10, 14 y 17.

#### Autenticación

##### 9. `login_succeeded`

- **Grupo:** oportunidad identificada
- **Categoría:** autenticación
- **Qué es / cuándo se dispara:** Un usuario inicia sesión correctamente: `POST /auth/login` valida las credenciales y emite el token que se guarda en la cookie de sesión.
- **Datos que necesita:** `client_id` (la marca del usuario). El usuario viaja en el envelope como `userId`; no se guarda nada de la contraseña.
- **Frase:** Capturamos `login_succeeded` porque necesitamos saber cuántos accesos hay por día y por cliente, y en qué franjas horarias, lo que nos permite tomar la decisión de detectar qué clientes casi no usan el backoffice y de elegir ventanas de mantenimiento que no coincidan con las horas de más uso.
- **Quién decide:** Miguel (comercial) | equipo técnico.

##### 10. `login_failed`

- **Grupo:** oportunidad identificada
- **Categoría:** autenticación
- **Qué es / cuándo se dispara:** Un intento de acceso es rechazado por credenciales incorrectas: `POST /auth/login` responde 401.
- **Datos que necesita:** `reason` (credenciales inválidas o API no disponible), `username_hash` (huella del usuario escrito, no el valor) e `ip_hash` (huella de la IP, opcional). Nunca la contraseña.
- **Datos sensibles:** el nombre de usuario escrito puede ser un dato personal y la IP también. Se guardan solo como huella (hash con sal) para poder agrupar intentos repetidos sin conservar el valor original. En este caso el usuario puede no existir, así que no hay `userId` en el envelope.
- **Frase:** Capturamos `login_failed` porque necesitamos saber cuántos intentos de acceso fallan por día y si se concentran en un mismo usuario o en una misma IP, lo que nos permite tomar la decisión de activar un límite de intentos o un bloqueo temporal (hoy no existe) y de avisar a quien tiene problemas para entrar.
- **Quién decide:** equipo técnico (seguridad).

##### 11. `session_expired`

- **Grupo:** oportunidad identificada
- **Categoría:** autenticación
- **Qué es / cuándo se dispara:** Una petición llega con una sesión que ya no es válida: la API responde 401 y el backoffice redirige a `/login`. Hoy ese 401 es genérico, así que para distinguir el motivo hay que comprobarlo al validar el token.
- **Datos que necesita:** `reason` (token caducado, token inválido o sin cookie de sesión) y `path` (la sección que se estaba usando).
- **Frase:** Capturamos `session_expired` porque necesitamos saber con qué frecuencia la sesión caduca mientras un operador trabaja y en qué secciones le pasa, lo que nos permite tomar la decisión de ajustar la duración del token o de renovarlo automáticamente para que no se pierda trabajo a medias.
- **Quién decide:** equipo técnico | Ana (almacén).

##### 12. `logout_completed`

- **Grupo:** oportunidad identificada
- **Categoría:** autenticación
- **Qué es / cuándo se dispara:** Un usuario cierra sesión de forma voluntaria y se borra la cookie de sesión.
- **Datos que necesita:** `client_id`. Si se puede calcular al cerrar, `session_duration_seconds` (cuánto duró la sesión).
- **Frase:** Capturamos `logout_completed` porque necesitamos saber cuántas sesiones terminan con un cierre voluntario y cuántas por caducidad, y cuánto duran, lo que nos permite tomar la decisión de ajustar la duración de la sesión con datos reales de uso.
- **Quién decide:** equipo técnico.
- **Estado:** descartado en esta iteración: no cambia ninguna decisión que no cubra ya `session_expired` (ver 3.3).

#### Rendimiento

##### 13. `api_latency_recorded`

- **Grupo:** oportunidad identificada
- **Categoría:** rendimiento
- **Qué es / cuándo se dispara:** Se mide en el backend el tiempo que tarda cada petición, desde que entra hasta que se responde (hoy ya se escribe en el log `api.timing`, pero nadie lo agrega ni lo consulta). Se registra también si la respuesta salió de la caché o se calculó de nuevo, para comparar el efecto de la caché.
- **Datos que necesita:** `endpoint` (la ruta como plantilla, por ejemplo `/inventory/{sku}/stock`, no con el valor real), `method`, `status_code`, `duration_ms`, `cache` (acierto, fallo o sin caché; lo indica la cabecera `X-FastAPI-Cache` de las rutas con caché) y `client_id`.
- **Frase:** Capturamos `api_latency_recorded` porque necesitamos saber cuánto tarda cada endpoint (mediana y percentil 95) y cuánto mejora cuando responde desde la caché, lo que nos permite tomar la decisión de qué endpoints optimizar (índices, caché, paginación) y de comprobar con datos que una optimización realmente funcionó.
- **Quién decide:** equipo técnico (backend).
- **Frecuencia:** es un evento de alto volumen (uno por petición). Se emite una vez por petición y el almacenamiento lo consolida por minuto y endpoint (cantidad, mediana, percentil 95 y máximo). No se muestrea, para no perder los percentiles altos.

##### 14. `page_load_recorded`

- **Grupo:** oportunidad identificada
- **Categoría:** rendimiento
- **Qué es / cuándo se dispara:** Se registra cuánto tarda en cargar una sección del backoffice. Se puede medir desde dos sitios: en el servidor de Next (tiempo de renderizado de la ruta, separando el de Next del del código de la aplicación) y en el navegador del usuario, con las métricas de carga (primer contenido, contenido principal y estabilidad visual) y el peso de lo que descarga (JavaScript y librerías).
- **Datos que necesita:** `path`, `metric` (nombre de la Web Vital), `value` (milisegundos, salvo CLS, que no tiene unidad) y `client_id`.
- **Frase:** Capturamos `page_load_recorded` porque necesitamos saber cuánto tarda en cargar cada sección y qué parte de ese tiempo es del servidor y cuál de las librerías y el JavaScript, lo que nos permite tomar la decisión de qué sección optimizar primero (dividir código, usar caché, reducir librerías).
- **Quién decide:** equipo técnico (frontend).
- **Estado:** incluido en la fase de captura, solo con la medida del navegador (Web Vitals).
- **Nota:** la medida del servidor existe hoy en los logs de Next; la del navegador necesita código en el cliente. La del navegador refleja lo que el usuario vive de verdad.

#### Errores

##### 15. `api_error_recorded`

- **Grupo:** oportunidad identificada
- **Categoría:** errores
- **Qué es / cuándo se dispara:** El backend responde con un error 4xx o 5xx en cualquier endpoint, salvo los rechazos de negocio de las órdenes (404, 409 y 422 en `POST /inbound-orders` y `POST /outbound-orders`), que se capturan solo como `order_rejected` (7). Es la vista técnica, guardada en nuestro propio almacén de datos, equivalente a lo que Sentry hace en el navegador pero en el servidor. No guarda la traza completa ni los datos de la petición. Tampoco se emite para lo que ya cubren otros eventos: los 401 (`login_failed` y `session_expired`) y el 409 de `PATCH /inventory/{sku}/stock` (`direct_stock_edit_rejected`).
- **Datos que necesita:** `endpoint` (ruta como plantilla), `method`, `status_code`, `duration_ms` (cuánto tardó la petición que falló) y `client_id` (opcional). El identificador de correlación (`requestId`) viaja en el envelope y permite unirlo con los logs y con el evento del front. El nombre de la excepción en los 5xx queda fuera de esta versión.
- **Frase:** Capturamos `api_error_recorded` porque necesitamos saber cuántos errores devuelve cada endpoint y de qué tipo, lo que nos permite tomar la decisión de arreglar primero los 5xx (averías nuestras) y de revisar los endpoints donde los usuarios chocan más con 4xx.
- **Quién decide:** equipo técnico (backend).
- **Sin solapamiento con la 7:** un rechazo de orden genera un solo evento (`order_rejected`), no dos. Si una orden falla por un error inesperado (5xx), ese sí es `api_error_recorded`.

##### 16. `frontend_error_captured`

- **Grupo:** oportunidad identificada
- **Categoría:** errores
- **Qué es / cuándo se dispara:** Una excepción no controlada ocurre en el navegador del usuario. Se captura con un listener global (errores no capturados y promesas rechazadas), con el límite de errores de React o con un proveedor externo tipo Sentry. Solo se capturan errores, no todo lo que se escribe en la consola.
- **Datos que necesita:** `error_name`, `message` (recortado y sin datos personales), `fingerprint` (huella del error para agrupar los repetidos), `path`, `client_id` (opcional) y `browser` (opcional: nombre y versión mayor, por ejemplo `Chrome 131`). La hora exacta del error viene en el `timestamp` del envelope.
- **Datos sensibles:** los mensajes y las trazas pueden incluir valores de la URL o del usuario. Se quitan los parámetros de la URL, se recorta el texto y no se envía la traza completa.
- **Frase:** Capturamos `frontend_error_captured` porque necesitamos saber qué errores sufren los usuarios en el navegador y cuáles se repiten más, lo que nos permite tomar la decisión de priorizar los repetidos (bugs de la aplicación) frente a los puntuales (fallos temporales de red) y mejorar la calidad del producto.
- **Quién decide:** equipo técnico (frontend).

#### Navegación

##### 17. `page_viewed`

- **Grupo:** oportunidad identificada
- **Categoría:** navegación
- **Qué es / cuándo se dispara:** Un usuario autenticado abre una sección del backoffice (inicio, envíos, inventario...).
- **Datos que necesita:** `path` (la ruta visitada), `section` (nombre de la sección) y `client_id`. El usuario viaja en el envelope. No se guardan parámetros de la URL que puedan contener datos personales.
- **Frase:** Capturamos `page_viewed` porque necesitamos saber qué secciones visitan más los operadores y con qué frecuencia, lo que nos permite tomar la decisión de priorizar mejoras, formación y soporte en las secciones más usadas y de revisar si hay secciones que casi nadie abre.
- **Quién decide:** Ana (almacén) | equipo técnico.
- **Estado:** incluido en la fase de captura.

##### 18. `form_abandoned`

- **Grupo:** oportunidad identificada
- **Categoría:** navegación
- **Qué es / cuándo se dispara:** Un usuario empieza a rellenar un formulario (órdenes o conteos) y sale de la página sin enviarlo. Solo se puede detectar en el navegador.
- **Datos que necesita:** `form` (órdenes o conteos), `filled_fields` (qué campos llegó a rellenar, solo los nombres, nunca los valores) y `time_spent_seconds`.
- **Frase:** Capturamos `form_abandoned` porque necesitamos saber en qué formularios y en qué campo se abandona el flujo a medias, lo que nos permite tomar la decisión de simplificar o reordenar el formulario donde más se deja a medias.
- **Quién decide:** equipo técnico (frontend).
- **Estado:** descartado en esta iteración: con solo dos formularios el volumen sería bajo y el coste de instrumentarlo en el navegador es alto (ver 3.3).

### 1.4 Catálogo final

Resumen de los 18 eventos del catálogo: 5 obligatorios (del BRIEFING) y 13 oportunidades identificadas, en 5 categorías. La ficha completa de cada uno (cuándo se dispara, datos y la frase "Capturamos…") está en el apartado que indica la última columna. De los 18, 15 entran en el esquema de la Fase 2; los otros 3 (8, 12 y 18) no se instrumentan en esta iteración y sus motivos están en el apartado 3.3.

| # | `event_type` | Categoría | Grupo | Quién decide | Ficha |
|---|---|---|---|---|---|
| 1 | `inbound_order_created` | negocio/inventario | obligatorio | Ana | 1.1 |
| 2 | `outbound_order_created` | negocio/inventario | obligatorio | Ana | 1.1 |
| 3 | `stock_threshold_triggered` | negocio/inventario | obligatorio | Miguel | 1.1 |
| 4 | `direct_stock_edit_rejected` | negocio/inventario | obligatorio | Operaciones de almacén | 1.1 |
| 5 | `inventory_discrepancy_detected` | negocio/inventario | obligatorio | Ana | 1.1 |
| 6 | `inventory_count_registered` | negocio/inventario | oportunidad | Ana | 1.2 |
| 7 | `order_rejected` | negocio/inventario | oportunidad | Ana, Miguel | 1.2 |
| 8 | `order_form_validation_failed` | errores | oportunidad | Equipo técnico (frontend) | 1.2 |
| 9 | `login_succeeded` | autenticación | oportunidad | Miguel, equipo técnico | 1.3 |
| 10 | `login_failed` | autenticación | oportunidad | Equipo técnico (seguridad) | 1.3 |
| 11 | `session_expired` | autenticación | oportunidad | Equipo técnico, Ana | 1.3 |
| 12 | `logout_completed` | autenticación | oportunidad | Equipo técnico | 1.3 |
| 13 | `api_latency_recorded` | rendimiento | oportunidad | Equipo técnico (backend) | 1.3 |
| 14 | `page_load_recorded` | rendimiento | oportunidad | Equipo técnico (frontend) | 1.3 |
| 15 | `api_error_recorded` | errores | oportunidad | Equipo técnico (backend) | 1.3 |
| 16 | `frontend_error_captured` | errores | oportunidad | Equipo técnico (frontend) | 1.3 |
| 17 | `page_viewed` | navegación | oportunidad | Ana, equipo técnico | 1.3 |
| 18 | `form_abandoned` | navegación | oportunidad | Equipo técnico (frontend) | 1.3 |

## Fase 2 — Event Envelope

Esta fase define cómo es **todo** evento de TrackFlow (el envelope), cómo se nombran (la taxonomía), qué propiedades puede llevar cada uno (el allowlist) y cómo se tratan los datos sensibles. El contrato validable está en [`event-schemas.json`](event-schemas.json) (JSON Schema draft-07); este documento lo explica. Cubre los 5 eventos obligatorios y 10 adicionales, de las cinco categorías.

### 2.1 Event Envelope

Todos los eventos llevan los mismos ocho campos, y todos son obligatorios. El envelope lo rellena el emisor del evento, no quien lo escribe a mano.

| Campo | Tipo | Qué es | De dónde sale |
|---|---|---|---|
| `eventId` | UUID | Identificador único del evento. Permite deduplicar si se reenvía | Se genera al emitir el evento |
| `timestamp` | fecha ISO 8601 en UTC | Momento en que ocurrió el evento (por ejemplo `2026-12-21T14:39:05Z`) | Reloj del emisor, en UTC |
| `sessionId` | texto | Identificador de la sesión del usuario | Se crea al iniciar sesión; en `login_failed` es una sesión anónima previa al login |
| `userId` | entero o `null` | Usuario que provoca el evento, como id interno (nunca nombre ni correo) | Token de la sesión; `null` si no hay usuario identificado |
| `event_type` | texto | Tipo de evento, en formato `entidad_acción` | Fijo por cada evento (ver 2.2) |
| `schemaVersion` | texto semver (`1.0.0`) | Versión del esquema de ese evento; sube cuando cambian sus propiedades | Fija en el código del emisor |
| `requestId` | texto | Identificador de correlación: el mismo valor en front, back y logs de una petición | Lo crea el primero que ve la petición y se propaga en una cabecera |
| `properties` | objeto | Payload propio del evento, restringido por su allowlist (2.3) | El emisor, solo con las claves permitidas |

El envelope no admite claves de más: un campo que no esté en la tabla se rechaza.

### 2.2 Taxonomía

Todos los `event_type` siguen `entidad_acción`: primero lo que ocurre sobre qué (en minúsculas, con guiones bajos) y al final el verbo en pasado. Los verbos son los mismos en todo el catálogo para que se lean igual:

| Verbo | Significado | Eventos |
|---|---|---|
| `created` | Algo se guardó correctamente | `inbound_order_created`, `outbound_order_created` |
| `registered` | Se registró una operación que no cambia el stock | `inventory_count_registered` |
| `triggered` | Se cruzó un umbral | `stock_threshold_triggered` |
| `detected` | El sistema encontró una anomalía | `inventory_discrepancy_detected` |
| `rejected` | El sistema impidió una acción | `direct_stock_edit_rejected`, `order_rejected` |
| `succeeded` / `failed` | Resultado de un intento | `login_succeeded`, `login_failed` |
| `expired` | Algo dejó de ser válido | `session_expired` |
| `recorded` | Se midió algo | `api_latency_recorded`, `api_error_recorded`, `page_load_recorded` |
| `viewed` | Se abrió una sección | `page_viewed` |
| `captured` | Se recogió algo del cliente | `frontend_error_captured` |

Reglas: un evento por hecho (el endpoint, el almacén o el motivo son propiedades, no tipos distintos) y cada fallo genera un solo evento (por ejemplo, un rechazo de orden es `order_rejected` y no también `api_error_recorded`).

### 2.3 Eventos y allowlist de propiedades

Cada evento admite **solo** las propiedades de su tabla (`additionalProperties: false`). "Sí" en obligatoria significa que el evento no es válido sin esa propiedad. Los eventos de inventario llevan siempre los cinco mínimos del BRIEFING: `warehouse`, `client_id`, `product_id`, `product_category` y `quantity`.

#### `inbound_order_created` (obligatorio, 1)

Se registra una orden de entrada: POST /inbound-orders guarda la orden y suma unidades al stock.

- **Categoría:** negocio/inventario  
- **Decisión que habilita:** Planificar la capacidad de almacén y el personal según el volumen entrante (Ana).

| Propiedad | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `warehouse` | `los_angeles`, `zaragoza` | sí | Código del almacén. |
| `client_id` | entero | sí | Id de la marca (cliente B2B) dueña del SKU. |
| `product_id` | texto | sí | SKU del producto. Cada SKU pertenece a un único cliente. |
| `product_category` | texto (minúsculas) | sí | Categoría del producto, en minúsculas, sin tildes ni espacios (solo letras, números y guiones bajos). La base de datos ya la guarda así (`electronica`, no `electrónica`). Una categoría nueva se acepta sin cambiar el esquema. |
| `quantity` | entero | sí | Unidades que sumó la orden. |
| `order_id` | entero | no | Identificador de la orden creada, para trazarla. |

#### `outbound_order_created` (obligatorio, 2)

Se registra una orden de salida: POST /outbound-orders guarda la orden y resta unidades al stock.

- **Categoría:** negocio/inventario  
- **Decisión que habilita:** Detectar cuellos de botella operativos antes de que afecten el SLA de entrega (Ana).

| Propiedad | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `warehouse` | `los_angeles`, `zaragoza` | sí | Código del almacén. |
| `client_id` | entero | sí | Id de la marca (cliente B2B) dueña del SKU. |
| `product_id` | texto | sí | SKU del producto. Cada SKU pertenece a un único cliente. |
| `product_category` | texto (minúsculas) | sí | Categoría del producto, en minúsculas, sin tildes ni espacios (solo letras, números y guiones bajos). La base de datos ya la guarda así (`electronica`, no `electrónica`). Una categoría nueva se acepta sin cambiar el esquema. |
| `quantity` | entero | sí | Unidades que restó la orden. |
| `order_id` | entero | no | Identificador de la orden creada, para trazarla. |

#### `stock_threshold_triggered` (obligatorio, 3)

Una salida deja el stock de un SKU por debajo del mínimo configurado. Se emite solo cuando la salida cruza el mínimo (antes estaba en el mínimo o por encima), no en cada salida de un SKU que ya estaba bajo.

- **Categoría:** negocio/inventario  
- **Decisión que habilita:** Alertar al cliente y al equipo comercial antes de un quiebre de stock (Miguel).

| Propiedad | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `warehouse` | `los_angeles`, `zaragoza` | sí | Código del almacén. |
| `client_id` | entero | sí | Id de la marca (cliente B2B) dueña del SKU. |
| `product_id` | texto | sí | SKU del producto. Cada SKU pertenece a un único cliente. |
| `product_category` | texto (minúsculas) | sí | Categoría del producto, en minúsculas, sin tildes ni espacios (solo letras, números y guiones bajos). La base de datos ya la guarda así (`electronica`, no `electrónica`). Una categoría nueva se acepta sin cambiar el esquema. |
| `quantity` | entero | sí | Unidades de la salida que cruzó el mínimo. |
| `new_quantity` | entero | sí | Stock que queda tras la salida. |
| `min_stock` | entero | sí | Mínimo configurado para ese SKU en ese almacén. |

#### `direct_stock_edit_rejected` (obligatorio, 4)

Un usuario intenta modificar el stock directamente, fuera de una orden, y el sistema lo rechaza: PATCH /inventory/{sku}/stock responde siempre 409.

- **Categoría:** negocio/inventario  
- **Decisión que habilita:** Reforzar la capacitación o los permisos en el almacén donde esto ocurre con más frecuencia (operaciones de almacén).

| Propiedad | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `warehouse` | `los_angeles`, `zaragoza` | sí | Código del almacén. |
| `client_id` | entero | sí | Id de la marca (cliente B2B) dueña del SKU. |
| `product_id` | texto | sí | SKU del producto. Cada SKU pertenece a un único cliente. |
| `product_category` | texto (minúsculas) | sí | Categoría del producto, en minúsculas, sin tildes ni espacios (solo letras, números y guiones bajos). La base de datos ya la guarda así (`electronica`, no `electrónica`). Una categoría nueva se acepta sin cambiar el esquema. |
| `quantity` | entero | sí | Valor que el usuario intentó fijar como stock (el rechazo no lo guarda). |

#### `inventory_discrepancy_detected` (obligatorio, 5)

Un conteo físico detecta una diferencia entre el stock del sistema y el real: POST /inventory/counts guarda un conteo cuya diferencia no es 0.

- **Categoría:** negocio/inventario  
- **Decisión que habilita:** Priorizar las auditorías de inventario en los SKUs con mayor tasa de discrepancia (Ana).

| Propiedad | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `warehouse` | `los_angeles`, `zaragoza` | sí | Código del almacén. |
| `client_id` | entero | sí | Id de la marca (cliente B2B) dueña del SKU. |
| `product_id` | texto | sí | SKU del producto. Cada SKU pertenece a un único cliente. |
| `product_category` | texto (minúsculas) | sí | Categoría del producto, en minúsculas, sin tildes ni espacios (solo letras, números y guiones bajos). La base de datos ya la guarda así (`electronica`, no `electrónica`). Una categoría nueva se acepta sin cambiar el esquema. |
| `quantity` | entero | sí | Diferencia entre lo contado y lo esperado (contado menos esperado); negativa si faltan unidades. Nunca 0: sin diferencia no hay discrepancia. |
| `count_id` | entero | sí | Identificador del conteo guardado, para trazarlo. |
| `expected_quantity` | entero | sí | Stock que decía el sistema en el momento del conteo. |
| `counted_quantity` | entero | sí | Unidades contadas físicamente. |

#### `inventory_count_registered` (oportunidad 6)

Se registra un conteo físico, con o sin diferencia: `POST /inventory/counts` guarda el conteo, lo compara con el stock del sistema y no modifica el stock.

- **Categoría:** negocio/inventario  
- **Decisión que habilita:** Calcular la tasa de discrepancia y priorizar las auditorías de inventario en los SKUs y almacenes donde más falla el sistema (Ana).

| Propiedad | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `warehouse` | `los_angeles`, `zaragoza` | sí | Código del almacén. |
| `client_id` | entero | sí | Id de la marca (cliente B2B) dueña del SKU. |
| `product_id` | texto | sí | SKU del producto. Cada SKU pertenece a un único cliente. |
| `product_category` | texto (minúsculas) | sí | Categoría del producto, en minúsculas, sin tildes ni espacios (solo letras, números y guiones bajos). La base de datos ya la guarda así (`electronica`, no `electrónica`). Una categoría nueva se acepta sin cambiar el esquema. |
| `quantity` | entero | sí | Diferencia entre lo contado y lo esperado (contado menos esperado); negativa si faltan unidades y 0 si el conteo coincide con el sistema. |
| `expected_quantity` | entero | sí | Stock que decía el sistema en el momento del conteo. |
| `counted_quantity` | entero | sí | Unidades contadas físicamente. |
| `count_id` | entero | no | Identificador del conteo guardado, para trazarlo. |
| `discrepancy` | booleano | sí | true si lo contado no coincide con el sistema (la diferencia no es 0). |

#### `order_rejected` (oportunidad 7)

La API rechaza una orden de entrada o de salida y no la guarda: POST /inbound-orders o POST /outbound-orders responden 404 (SKU o almacén inexistente, o sin stock en ese almacén), 409 (stock insuficiente en una salida) o 422 (datos inválidos).

- **Categoría:** negocio/inventario  
- **Decisión que habilita:** Corregir lo que confunde a los operadores (formularios, datos) y reponer antes el stock de los SKUs donde más salidas no se pueden servir (Ana, Miguel).

| Propiedad | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `warehouse` | `los_angeles`, `zaragoza` o null | sí | Código del almacén. |
| `client_id` | entero o null | sí | Id de la marca (cliente B2B) dueña del SKU. |
| `product_id` | texto o null | sí | SKU del producto. Cada SKU pertenece a un único cliente. |
| `product_category` | texto (minúsculas) o null | sí | Categoría del producto, en minúsculas, sin tildes ni espacios (solo letras, números y guiones bajos). La base de datos ya la guarda así (`electronica`, no `electrónica`). Una categoría nueva se acepta sin cambiar el esquema. |
| `quantity` | entero o null | sí | Unidades que se intentaron mover; null si el valor enviado ni siquiera era un número. |
| `order_type` | `inbound`, `outbound` | sí | Tipo de orden rechazada: entrada o salida. |
| `reason` | `sku_not_found`, `warehouse_not_found`, `no_stock_row`, `insufficient_stock`, `invalid_data` | sí | Motivo del rechazo. |
| `status_code` | `404`, `409`, `422` | sí | Código de estado HTTP con el que la API respondió. |
| `available_quantity` | entero | no | Stock disponible en ese momento. Solo en el 409 (stock insuficiente). |

#### `login_succeeded` (oportunidad 9)

Un usuario inicia sesión correctamente: POST /auth/login valida las credenciales y emite el token que se guarda en la cookie de sesión.

- **Categoría:** autenticación  
- **Decisión que habilita:** Detectar qué clientes casi no usan el backoffice y elegir ventanas de mantenimiento que no coincidan con las horas de más uso (Miguel, equipo técnico).

| Propiedad | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `client_id` | entero | sí | Id de la marca (cliente B2B) dueña del SKU. |

#### `login_failed` (oportunidad 10)

Un intento de acceso no se completa: POST /auth/login responde 401 (credenciales incorrectas) o la API no está disponible (error de red o 5xx).

- **Categoría:** autenticación  
- **Decisión que habilita:** Activar un límite de intentos o un bloqueo temporal (hoy no existe) y avisar a quien tiene problemas para entrar (equipo técnico, seguridad).

| Propiedad | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `reason` | `invalid_credentials`, `network_error` | sí | Motivo del fallo: credenciales rechazadas, o API no disponible. No se distingue usuario inexistente de contraseña errónea para no revelar qué usuarios existen. |
| `username_hash` | texto | sí | Huella SHA-256 con sal del usuario escrito (64 caracteres hexadecimales). Nunca el valor original. |
| `ip_hash` | texto | no | Huella SHA-256 con sal de la IP de origen. Opcional. |

#### `session_expired` (oportunidad 11)

Una petición llega con una sesión que ya no es válida: la API responde 401 y el backoffice redirige a /login.

- **Categoría:** autenticación  
- **Decisión que habilita:** Ajustar la duración del token o renovarlo automáticamente para que no se pierda trabajo a medias (equipo técnico, Ana).

| Propiedad | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `reason` | `token_expired`, `token_invalid`, `cookie_missing` | sí | Por qué la sesión dejó de ser válida. |
| `path` | texto | sí | Ruta de la página, sin parámetros de URL ni fragmento (pueden contener datos personales). |

#### `api_latency_recorded` (oportunidad 13)

El backend mide cuánto tarda en responder cada petición. Un único evento para toda la API: el endpoint va como valor de una propiedad, no como un tipo de evento distinto.

- **Categoría:** rendimiento  
- **Decisión que habilita:** Decidir qué endpoints optimizar (índices, caché, paginación) y comprobar con datos que una optimización funcionó (equipo técnico, backend).

| Propiedad | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `endpoint` | texto | sí | Ruta del endpoint como plantilla (por ejemplo /inventory/{sku}/stock), no con el valor real, para agrupar todas las peticiones del mismo endpoint y no guardar datos en la URL. |
| `method` | `GET`, `POST`, `PATCH`, `PUT`, `DELETE` | sí | Método HTTP de la petición. |
| `status_code` | entero | sí | Código de estado HTTP de la respuesta. |
| `duration_ms` | número | sí | Tiempo que tardó el backend en responder, en milisegundos, desde que entra la petición hasta que sale la respuesta. |
| `cache` | `hit`, `miss`, `none` | sí | hit si la respuesta salió de la caché, miss si se calculó y se guardó, none si el endpoint no usa caché. Sirve para comparar el efecto de la caché. |
| `client_id` | entero o null | no | Marca del usuario; null si la petición no está autenticada (por ejemplo, el login). |

#### `api_error_recorded` (oportunidad 15)

El backend responde con un error 4xx o 5xx en cualquier endpoint, salvo los rechazos de negocio de las órdenes (404, 409 y 422 en `POST /inbound-orders` y `POST /outbound-orders`), que se capturan solo como `order_rejected`.

- **Categoría:** errores  
- **Decisión que habilita:** Arreglar primero los 5xx (averías nuestras) y revisar los endpoints donde los usuarios chocan más con 4xx (equipo técnico, backend).

| Propiedad | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `endpoint` | texto | sí | Ruta del endpoint como plantilla (por ejemplo /inventory/{sku}/stock), no con el valor real, para agrupar todas las peticiones del mismo endpoint y no guardar datos en la URL. |
| `method` | `GET`, `POST`, `PATCH`, `PUT`, `DELETE` | sí | Método HTTP de la petición. |
| `status_code` | entero | sí | Código de estado HTTP de error (4xx o 5xx). Nunca 401: los 401 son login_failed (en el login) o session_expired (en el resto). |
| `duration_ms` | número | sí | Tiempo que tardó el backend en responder, en milisegundos, desde que entra la petición hasta que sale la respuesta. |
| `client_id` | entero o null | no | Marca del usuario; null si la petición no está autenticada (por ejemplo, el login). |

#### `frontend_error_captured` (oportunidad 16)

Una excepción no controlada ocurre en el navegador del usuario. Se captura con un listener global (errores no capturados y promesas rechazadas), con el límite de errores de React o con un proveedor externo. Solo errores, no todo lo que se escribe en la consola.

- **Categoría:** errores  
- **Decisión que habilita:** Priorizar los errores repetidos (bugs de la aplicación) frente a los puntuales (fallos temporales de red) y mejorar la calidad del producto (equipo técnico, frontend).

| Propiedad | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `error_name` | texto | sí | Tipo del error (por ejemplo TypeError, ReferenceError, ChunkLoadError). |
| `message` | texto | sí | Mensaje del error, recortado a 300 caracteres y sin parámetros de URL ni valores de formularios, que pueden contener datos personales. |
| `fingerprint` | texto | sí | Huella del error (hash del tipo, el mensaje normalizado y la primera línea de la traza) para agrupar los repetidos y priorizar por repetición. No se envía la traza completa. |
| `path` | texto | sí | Ruta de la página, sin parámetros de URL ni fragmento (pueden contener datos personales). |
| `client_id` | entero o null | no | Marca del usuario; null si el error ocurre sin sesión. Conviene rellenarlo en el servidor desde la sesión al recibir el evento, no confiar en el que envía el navegador. |
| `browser` | texto | no | Nombre del navegador y su versión mayor (por ejemplo Chrome 131). No se guarda el texto completo del user agent, que permite reconocer a una persona. |

#### `page_load_recorded` (oportunidad 14)

El navegador mide la carga de una página con las Web Vitals. Un evento por métrica.

- **Categoría:** rendimiento  
- **Decisión que habilita:** Decidir qué sección optimizar primero (equipo técnico, frontend).

| Propiedad | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `path` | texto | sí | Ruta de la página cargada, sin parámetros de URL ni fragmento. |
| `metric` | `TTFB`, `FCP`, `LCP`, `CLS`, `INP` | sí | Nombre de la Web Vital. |
| `value` | número | sí | Milisegundos, salvo CLS, que es una puntuación sin unidad. |
| `client_id` | entero o null | no | Marca del usuario; null si la página se cargó sin sesión (el login). |

#### `page_viewed` (oportunidad 17)

Un usuario autenticado abre una sección del backoffice.

- **Categoría:** navegación  
- **Decisión que habilita:** Priorizar mejoras, formación y soporte en las secciones más usadas (Ana, equipo técnico).

| Propiedad | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `path` | texto | sí | Ruta visitada, sin parámetros de URL ni fragmento. |
| `section` | texto (minúsculas) | sí | Código de la sección (`summary`, `inventory`, `shipments`). |
| `client_id` | entero | sí | Marca del usuario. |

### 2.4 Datos sensibles y anonimización

Regla general: ningún evento lleva contraseñas, tokens, cookies, correos, nombres ni direcciones IP en claro. A la persona solo se la identifica por `userId` (un id interno). Los eventos de inventario describen mercancía de almacén y no llevan datos del destinatario ni del transportista.

| Evento | Riesgo | Tratamiento antes de emitirlo |
|---|---|---|
| `login_failed` | **Alto**: el usuario escrito y la IP pueden ser datos personales | Se guardan solo como huella SHA-256 con sal (`username_hash`, `ip_hash`), nunca el valor. `userId` va en `null`. El motivo no distingue usuario inexistente de contraseña errónea, para no revelar qué usuarios existen. La contraseña no se guarda |
| `frontend_error_captured` | **Medio**: los mensajes y las trazas pueden contener valores de la URL o del usuario | Se quitan los parámetros de la URL, el mensaje se recorta a 300 caracteres, no se envía la traza completa ni la IP, y del navegador solo su nombre y versión mayor |
| `session_expired`, `api_latency_recorded`, `api_error_recorded` | **Bajo**: las rutas pueden llevar valores (un SKU, un id) | La ruta se guarda como plantilla (`/inventory/{sku}/stock`), sin valores ni parámetros de URL; el esquema rechaza `?` y `#` |
| `order_rejected` | **Bajo**: puede llevar un SKU o un almacén inexistente escritos por el usuario | Los datos que dependen de un producto o almacén que no existen van en `null`; no se guarda texto libre |
| Resto de eventos de inventario y de acceso | Ninguno | Solo ids internos, códigos de almacén y cantidades |

### 2.5 Cómo se valida

- `event-schemas.json` es un JSON Schema draft-07. La lista `oneOf` del final contiene los 15 eventos; un evento es válido si cumple exactamente uno.
- La primera versión (13 eventos) se comprobó con un validador real (`jsonschema` con comprobación de formatos): el esquema es válido, los 13 eventos de ejemplo se aceptan y se rechazan 23 casos inválidos (propiedad de más, propiedad que falta, valor fuera de la lista, `eventId` que no es UUID, `timestamp` que no es ISO 8601, ruta con parámetros, categoría con tilde, con mayúsculas o con espacios, usuario en claro en vez de huella y otros).
- Reglas especiales: `order_rejected` exige `available_quantity` cuando el código es 409; `api_error_recorded` solo acepta errores 4xx y 5xx y excluye lo que ya cubren otros eventos (el 401, los 404, 409 y 422 de las órdenes y el 409 del cambio directo de stock); `login_succeeded` exige `userId` y `login_failed` lo exige `null`.
- `product_category` es texto con formato (minúsculas, sin tildes ni espacios, solo letras, números y guiones bajos): la base de datos ya guarda el valor así, y una categoría nueva se acepta sin cambiar el esquema.

## Fase 3 — Estrategia de entrega

### 3.1 Stream o batch

**Stream** procesa cada evento según llega, en segundos. **Batch** acumula los eventos y los procesa juntos cada cierto tiempo (cada hora o cada noche). El criterio para elegir es la urgencia de la decisión que alimenta el evento: **si la decisión pierde valor cuando el dato llega tarde, va por stream; si se toma con el acumulado, va por batch.** La preferencia técnica no entra en la decisión.

| # | Evento | Modo | Justificación |
|---|---|---|---|
| 3 | `stock_threshold_triggered` | **Stream** | La alerta al cliente y al equipo comercial solo sirve antes del quiebre de stock (Miguel) |
| 10 | `login_failed` | **Stream** | Detectar un ataque de fuerza bruta y bloquear exige verlo en segundos |
| 2 | `outbound_order_created` | **Stream** | Los cuellos de botella se detectan dentro del día, antes de que afecten al SLA de entrega (Ana) |
| 15 | `api_error_recorded` | **Stream** | Los errores 5xx son averías propias y hay que enterarse cuando ocurren |
| 1 | `inbound_order_created` | Batch | Planificar capacidad y personal según el volumen entrante es una decisión semanal; unas horas de retraso no la cambian |
| 6 | `inventory_count_registered` | Batch | La tasa de discrepancia se calcula sobre el acumulado de conteos |
| 5 | `inventory_discrepancy_detected` | Batch | Priorizar auditorías es una decisión periódica sobre tasas por SKU y almacén |
| 4 | `direct_stock_edit_rejected` | Batch | Reforzar la capacitación o los permisos se decide con la frecuencia por almacén, no al minuto |
| 7 | `order_rejected` | Batch | Corregir formularios y reponer stock se decide con el acumulado del día |
| 9 | `login_succeeded` | Batch | El uso por cliente y la hora de más acceso se miran agregados |
| 11 | `session_expired` | Batch | Ajustar la duración del token se decide con la frecuencia de caducidades |
| 13 | `api_latency_recorded` | Batch | Se consolida por minuto y se analiza en percentiles; ver 3.2 |
| 16 | `frontend_error_captured` | Batch | Priorizar por repetición requiere acumular, no verlos uno a uno |
| 14 | `page_load_recorded` | Batch | Se analiza en percentiles por sección |
| 17 | `page_viewed` | Batch | El uso por sección se mira agregado |

Resumen: 4 eventos por stream y 11 por batch.

### 3.2 Throttle y debounce

El **throttle** limita cuántos eventos se emiten en un intervalo; el **debounce** espera a que termine una ráfaga y emite uno solo. Solo hay tres eventos con riesgo de volumen o de ráfaga:

| Evento | Riesgo | Estrategia |
|---|---|---|
| `api_latency_recorded` | Un evento por petición: es el de más volumen | **No se muestrea.** Se emite una vez por petición y el almacenamiento lo consolida por minuto y endpoint (cantidad, mediana, percentil 95 y máximo). Muestrear perdería los percentiles altos, que son lo que importa |
| `frontend_error_captured` | Un error repetido en bucle puede generar miles de eventos desde un navegador | **Throttle en el cliente:** como máximo un evento por huella (`fingerprint`) cada 60 segundos y 20 por sesión; el resto se descarta en el navegador |
| `api_error_recorded` | Un endpoint que falla en bucle puede generar una ráfaga de 5xx | **Throttle en el servidor:** como máximo 60 eventos por minuto y por endpoint; el resto se descarta y queda contado en el log |

`login_failed` **no** se limita: su volumen es bajo y cada intento cuenta para detectar un ataque. No se usa debounce en ningún evento, porque no capturamos eventos de interfaz que lleguen en ráfaga (clics, escritura o movimiento).

### 3.3 Riesgos y exclusiones

#### Eventos considerados y no incluidos en el esquema

El catálogo de la Fase 1 tiene 18 eventos y el esquema de la Fase 2 incluye 15. `page_load_recorded` y `page_viewed` se difirieron al principio y se incorporaron en la fase de captura, para cubrir rendimiento y navegación. Estos tres no se instrumentan:

| # | Evento | Decisión | Motivo |
|---|---|---|---|
| 8 | `order_form_validation_failed` | Descartado | El formulario ya valida en el navegador (campos obligatorios, mínimo y máximo, solo enteros), así que casi nunca llegan datos inválidos a la acción. Lo que importa de los rechazos lo cubre `order_rejected` |
| 12 | `logout_completed` | Descartado | No cambia ninguna decisión que no cubra ya `session_expired`; con la duración de sesión basta |
| 18 | `form_abandoned` | Descartado | Solo hay dos formularios, el volumen sería muy bajo y exige código en el navegador, con un coste alto para el valor que da; los fallos ya los cubren `order_rejected` y `inventory_count_registered` |

#### Datos que no se capturan

| Dato | Motivo |
|---|---|
| Contraseñas, tokens y cookies | Credenciales: nunca deben salir del sistema, ni siquiera en un error |
| Nombre, correo e IP en claro | Datos personales. A la persona se la identifica por `userId`; en `login_failed` solo como huella con sal |
| Valores de formularios y contenido de la consola del navegador | Pueden contener datos personales; solo se captura el tipo de error y un mensaje recortado |
| Texto completo del navegador (user agent) y traza completa de errores | Permiten reconocer a una persona y pueden incluir valores de la URL |
| Mensaje de detalle (`detail`) de las respuestas de error de la API | Algunos incluyen datos de negocio; el código de estado y el motivo bastan |
| Datos del destinatario final y del transportista | Pertenecen al dominio de la última milla, fuera del alcance de este sistema |
| Clics, movimientos y pulsaciones de teclas | Volumen muy alto y riesgo de privacidad, sin ninguna decisión de negocio que lo justifique |

#### Riesgos

| Riesgo | Mitigación |
|---|---|
| Un fallo del propio sistema de telemetría no debe romper la aplicación | La emisión de eventos nunca debe lanzar un error hacia el usuario: si falla, se descarta y se registra |
| Un evento mal formado llega al almacenamiento | Se valida contra `event-schemas.json` y se rechaza lo que no cumple, incluida cualquier propiedad fuera del allowlist |
| Cambiar un evento rompe a quien lo lee | Cada evento lleva `schemaVersion`; un cambio incompatible sube la versión mayor |
| `userId` e `ip_hash` permiten reconstruir hábitos de una persona | Acceso restringido a la telemetría y plazos de conservación limitados (ver 3.4) |
| El `client_id` que envía el navegador no es de fiar | En `frontend_error_captured` se rellena en el servidor desde la sesión al recibir el evento |

### 3.4 Plazo de conservación (a validación - es especulativo)

Esta tabla es una **propuesta técnica**: la decisión final corresponde al responsable de protección de datos o a legal, y los valores pueden cambiar. Criterio: lo que lleva datos personales o solo sirve para detectar problemas recientes se guarda poco; lo que alimenta decisiones de negocio y no identifica a nadie se guarda más.

| Dato | Plazo propuesto | Razón |
|---|---|---|
| `login_failed` (huellas de usuario e IP) | 90 días | Solo sirve para detectar ataques recientes |
| `frontend_error_captured` | 90 días | Un error antiguo ya está corregido o ya no ocurre |
| `api_error_recorded` | 90 días | Mismo criterio: sirve para arreglar fallos recientes |
| `api_latency_recorded` en bruto | 30 días | Pasado ese plazo basta con el consolidado por minuto |
| Consolidados de latencia (cantidad, mediana, p95, máximo) | 2 años | Permiten ver tendencias y no llevan datos personales |
| `login_succeeded`, `session_expired` | 1 año | Se analizan agregados, con `userId` interno |
| Eventos de inventario (órdenes, umbrales, conteos, discrepancias, rechazos) | 2 años | Alimentan el análisis de negocio y la auditoría de trazabilidad |

Al vencer el plazo, los eventos se borran. Los consolidados que no contienen `userId` ni huellas pueden conservarse más tiempo.

## Fase 4 — Almacenamiento

`POST /telemetry/events` (`services/telemetry/router.py`) guarda los eventos en la tabla `telemetry_events` de Supabase. El script de la tabla y sus índices está en [`telemetry_events.sql`](telemetry_events.sql). La URL del endpoint y el frontend no cambian.

### 4.1 Conexión

La telemetría usa su propia conexión (`SUPABASE_DB_URL`, Session pooler). El resto del backend sigue en el Postgres local (`DATABASE_URL`). El modelo `TelemetryEventRow` usa una base aparte (`TelemetryBase`) para que `create_all` no cree la tabla en local.

### 4.2 Mapeo del envelope a la tabla

| Columna | Origen | Tipo |
|---|---|---|
| `id` | `eventId` | `uuid` (clave primaria) |
| `timestamp` | `timestamp` | `timestamptz` |
| `event_type` | `event_type` | `text` |
| `service` | fijo: `backoffice` | `text` |
| `session_id` | `sessionId` | `text` |
| `request_id` | `requestId` | `text` |
| `user_id` | `userId` | `integer`, admite `null` |
| `tags` | `properties` filtradas por el allowlist | `jsonb` |

`schemaVersion` se valida pero no se guarda. El mapeo se dedujo del envelope (apartado 2.1).

Índices: `timestamp`, `event_type` y GIN sobre `tags` (búsquedas con `@>`).

### 4.3 Comportamiento del endpoint

- Acepta `{"events": [...]}` y valida cada elemento con `TelemetryEvent`, sin modificar el modelo. Un evento inválido no cancela el lote.
- Un `event_type` fuera del allowlist se rechaza; las propiedades no permitidas se descartan y el evento se guarda.
- Los eventos válidos se insertan en una sola operación. Un `eventId` ya guardado se omite.
- Responde `200` con `{"received", "stored", "rejected"}`; `rejected` es `received - stored`, así que incluye los repetidos.

### 4.4 Límites actuales

- El backend no valida contra `event-schemas.json`: comprueba el envelope y el allowlist, no los tipos ni valores de cada propiedad.
- Los plazos de conservación (3.4) siguen siendo una propuesta: no hay borrado implementado.
- El consolidado por minuto de `api_latency_recorded` no está implementado.

## Fase 5 — Informe técnico

`GET /telemetry/report?start_date=&end_date=` (ISO 8601, UTC; por defecto, últimos 7 días; inicio inclusivo, fin exclusivo).

Cálculo en `services/telemetry/analysis.py` con Pandas; endpoint en `services/telemetry/router.py`.

| Métrica | Agrupación |
|---|---|
| `events_per_day` | día |
| `error_rate_by_type` | día y tipo de error |
| `auth_failure_rate` | día |
| `page_load_by_metric` | día y métrica |

Caché en memoria de 60 s por `(start_date, end_date)`. Dashboard en `/telemetry` del backoffice.

Límites: endpoint sin autenticación; caché local a cada proceso.