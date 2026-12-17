import { redirect } from "next/navigation";
import type { KpisResponse, WeeklyPoint, ShipmentsResponse, InventoryItem, WarehouseItem} from "./models";
import { SESSION_COOKIE } from "./session";
import { cookies } from "next/headers";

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
 * @returns El cuerpo de la respuesta, ya convertido a `T`.
 * @throws Error si la API responde con un estado distinto de 2xx y de 401.
 */
async function apiGet<T>(path: string): Promise<T> {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!token) redirect("/login")

    const res = await fetch(`${process.env.API_URL}${path}`, { 
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store" 
    });
    if (res.status === 401) {
        redirect("/login")
    }
    if (!res.ok) {
        throw new Error(`Error ${res.status} al pedir ${path}`);
    }
    return res.json();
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