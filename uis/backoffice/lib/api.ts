import { redirect } from "next/navigation";
import type { KpisResponse, WeeklyPoint, ShipmentsResponse, InventoryItem, WarehouseItem, OrderInput, OrderResponse, OutboundOrderResponse, CountInput, InventoryCountResponse, ApiResult, TelemetryReportData, WeeklyReportData } from "./models";
import { SESSION_COOKIE } from "./session";
import { cookies } from "next/headers";

/**
 * Convierte recursivamente las claves de un JSON de `snake_case` a `camelCase`.
 *
 * La API de Python usa `snake_case`; en el front usamos `camelCase`. Se aplica
 * en un solo sitio (`apiGet` y `apiPost`) para que ningún componente vea los
 * nombres de la API. Solo cambia las claves: los valores no se tocan.
 *
 * @param value JSON ya parseado (objeto, lista o valor simple).
 * @returns El mismo JSON con las claves en `camelCase`.
 */
function camelizeKeys(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(camelizeKeys);
    if (value !== null && typeof value === "object") {
        return Object.fromEntries(
            Object.entries(value).map(([key, item]) => [
                key.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase()),
                camelizeKeys(item),
            ])
        );
    }
    return value;
}

/**
 * Hace un `GET` autenticado a la API y devuelve el JSON tipado.
 *
 * Centraliza lo que se repetiría en cada endpoint: la URL base, el token de
 * sesión, la comprobación del estado y la conversión a JSON. Solo se puede
 * llamar desde el servidor (Server Components), porque lee la cookie de sesión
 * (`httpOnly`) y usa la URL privada de la API.
 *
 * La marca no se envía: la API la saca del token. Si no hay cookie o la API
 * responde 401 (token caducado o inválido), redirige a `/login`.
 *
 * No se cachea en Next (`no-store`): son datos de una marca y la caché la hace
 * FastAPI, con invalidación al crear un envío.
 *
 * @param path Ruta de la API, con su query string (por ejemplo, `/shipments?page=1`).
 * @returns El cuerpo de la respuesta, ya convertido a `T` y con las claves en `camelCase`.
 * @throws Error si la API responde con un estado distinto de 2xx y de 401.
 */
async function apiGet<T>(path: string): Promise<T> {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!token) redirect("/login?reason=cookie_missing")

    const res = await fetch(`${process.env.API_URL}${path}`, { 
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store" 
    });
    if (res.status === 401) {
        redirect("/login?reason=token_invalid")
    }
    if (!res.ok) {
        throw new Error(`Error ${res.status} al pedir ${path}`);
    }
    return camelizeKeys(await res.json()) as T;
}


/**
 * Hace un `POST` autenticado a la API con un cuerpo JSON.
 *
 * Igual que `apiGet` en lo demás (URL base, token de la cookie, redirección a
 * `/login` ante un 401, sin caché), pero **no lanza** si la API rechaza la
 * petición (404, 409, 422...): devuelve el mensaje de la API para que el
 * formulario lo muestre. Los errores del servidor (5xx) devuelven un mensaje
 * genérico. Solo se puede llamar desde el servidor.
 *
 * @param path Ruta de la API (por ejemplo, `/inbound-orders`).
 * @param body Cuerpo de la petición; se envía como JSON.
 * @param method Método HTTP; por defecto, `POST`.
 * @returns `{ ok: true, data }` si la API respondió 2xx, o `{ ok: false, error, status }` con el
 *   motivo. Si la API rechazó una orden, trae además `code` y, si falta stock, `availableQuantity`.
 */
async function apiPost<T>(path: string, body: unknown, method = "POST"): Promise<ApiResult<T>> {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!token) redirect("/login?reason=cookie_missing")

    const res = await fetch(`${process.env.API_URL}${path}`, {
        method: method,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store"
    });
    if (res.status === 401) {
        redirect("/login?reason=token_invalid")
    }
    if (!res.ok) {
        if (res.status >= 500) return { ok: false, status: res.status, error: "Error del servidor. Inténtalo de nuevo más tarde." };
        const payload = await res.json().catch(() => null);
        const detail = payload?.detail;
        return { ok: false, status: res.status, error: (typeof detail === "string" ? detail : detail?.message) ?? "Los datos enviados no son válidos." , code: detail?.code, availableQuantity: detail?.available_quantity};
    }
    return { ok: true, data: camelizeKeys(await res.json()) as T};
}

/**
 * Pide a la API los indicadores clave de la marca del usuario (`GET /kpis`).
 *
 * @returns Los KPIs tal como los devuelve la API (nombres en snake_case).
 */
export const fetchKpis = () =>
    apiGet<KpisResponse>(`/kpis`);

/**
 * Pide a la API los envíos por día de la última semana de la marca del usuario
 * (`GET /shipments/weekly`).
 *
 * @returns Siete puntos, del más antiguo al más reciente, con cero si no hubo envíos.
 */
export const fetchWeekly = () =>
  apiGet<WeeklyPoint[]>(`/shipments/weekly`);


/**
 * Pide a la API una página de envíos de la marca del usuario (`GET /shipments`).
 *
 * @param page Número de página, desde 1.
 * @param pageSize Envíos por página.
 * @returns La página de envíos y el total de envíos de la marca.
 */
export const fetchShipments = (page: number, pageSize: number)  =>
    apiGet<ShipmentsResponse>(`/shipments?page=${page}&page_size=${pageSize}`)

/**
 * Pide a la API el stock de la marca del usuario (`GET /inventory`).
 *
 * No se cachea: el stock cambia con cada orden.
 *
 * @returns Una fila por SKU y almacén, ordenadas por SKU y luego por almacén.
 */
export const fetchInventory = () => 
    apiGet<InventoryItem[]>("/inventory")

/**
 * Pide a la API los almacenes de TrackFlow (`GET /warehouses`), iguales para
 * todas las marcas.
 *
 * @returns Los almacenes con su código, nombre y país.
 */
export const fetchWarehouses = () => 
    apiGet<WarehouseItem[]>("/warehouses")

/**
 * Crea una orden de entrada (`POST /inbound-orders`): suma unidades al stock
 * de un SKU en un almacén.
 *
 * @param order SKU, código de almacén y cantidad.
 * @returns La orden creada con el stock resultante, o el motivo del rechazo.
 */
export const createInboundOrder = (order: OrderInput) =>
    apiPost<OrderResponse>("/inbound-orders", order)

/**
 * Crea una orden de salida (`POST /outbound-orders`): resta unidades al stock
 * de un SKU en un almacén. La API responde 409 si no hay stock suficiente.
 *
 * @param order SKU, código de almacén y cantidad.
 * @returns La orden creada, el stock resultante y si cruzó el mínimo, o el motivo del rechazo.
 */
export const createOutboundOrder = (order: OrderInput) =>
    apiPost<OutboundOrderResponse>("/outbound-orders", order)

/**
 * Registra un conteo físico (`POST /inventory/counts`): la API lo compara con
 * el stock del sistema y guarda el resultado. No modifica el stock.
 *
 * La API recibe `counted_quantity` (snake_case), así que se renombra aquí.
 *
 * @param count SKU, código de almacén y cantidad contada.
 * @returns El conteo con lo esperado, la diferencia y si hay discrepancia, o el motivo del rechazo.
 */
export const createInventoryCount = ({ sku, warehouse, countedQuantity }: CountInput) =>
    apiPost<InventoryCountResponse>("/inventory/counts", { sku, warehouse, counted_quantity: countedQuantity })

/**
 * Intenta fijar el stock directamente (`PATCH /inventory/{sku}/stock`).
 *
 * La API lo rechaza siempre con un 409, porque el stock solo cambia con órdenes.
 *
 * @param sku SKU del producto.
 * @param warehouse Código del almacén.
 * @param quantity Stock que se intenta fijar.
 * @returns El motivo del rechazo y su `status`.
 */
export const editStock = (sku: string, warehouse: string, quantity: number) =>
    apiPost<never>(`/inventory/${encodeURIComponent(sku)}/stock`, { warehouse, quantity }, "PATCH");


/**
 * Pide a la API el informe técnico de telemetría (`GET /telemetry/report`).
 *
 * @returns El periodo y las métricas de los últimos 7 días.
 */
export const fetchTelemetryReport = () =>
    apiGet<TelemetryReportData>("/telemetry/report")

/**
 * Pide a la API los KPIs semanales por almacén y cliente
 * (`GET /reporting/weekly-warehouse-client-performance`).
 *
 * Sin indicar semana, la API devuelve la última con datos. Si no hay ninguna,
 * responde 404 y la función lanza un error.
 *
 * @returns El lunes de la semana y una fila por almacén y cliente.
 */
export const fetchWeeklyReport = () =>
    apiGet<WeeklyReportData>("/reporting/weekly-warehouse-client-performance")