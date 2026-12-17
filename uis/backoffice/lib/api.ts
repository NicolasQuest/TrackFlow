import type { KpisResponse, WeeklyPoint, ShipmentsResponse } from "./models";

/**
 * Hace un `GET` a la API y devuelve el JSON tipado.
 *
 * Centraliza lo que se repetiría en cada endpoint: la URL base, la
 * comprobación del estado y la conversión a JSON.
 *
 * No se cachea en Next (`no-store`): son datos de una marca y la caché la hace
 * FastAPI, con invalidación al crear un envío.
 *
 * @param path Ruta de la API, con su query string (por ejemplo, `/kpis?brand_id=1`).
 * @returns El cuerpo de la respuesta, ya convertido a `T`.
 * @throws Error si la API responde con un estado distinto de 2xx.
 */
async function apiGet<T>(path: string): Promise<T> {
    const res = await fetch(`${process.env.API_URL}${path}`, { cache: "no-store" });
    if (!res.ok) {
        throw new Error(`Error ${res.status} al pedir ${path}`);
    }
    return res.json();
}

/**
 * Pide a la API los indicadores clave de una marca (`GET /kpis`).
 *
 * @param brandId Identificador de la marca.
 * @returns Los KPIs tal como los devuelve la API (nombres en snake_case).
 */
export const fetchKpis = (brandId: number) =>
    apiGet<KpisResponse>(`/kpis?brand_id=${brandId}`);

/**
 * Pide a la API los envíos por día de la última semana de una marca
 * (`GET /shipments/weekly`).
 *
 * @param brandId Identificador de la marca.
 * @returns Siete puntos, del más antiguo al más reciente, con cero si no hubo envíos.
 */
export const fetchWeekly = (brandId: number) =>
  apiGet<WeeklyPoint[]>(`/shipments/weekly?brand_id=${brandId}`);


/**
 * Pide a la API una página de envíos de una marca (`GET /shipments`).
 *
 * @param brandId Identificador de la marca.
 * @param page Número de página, desde 1.
 * @param pageSize Envíos por página.
 * @returns La página de envíos y el total de envíos de la marca.
 */
export const fetchShipments = (brandId: number, page: number, pageSize: number)  =>
    apiGet<ShipmentsResponse>(`/shipments?brand_id=${brandId}&page=${page}&page_size=${pageSize}`)