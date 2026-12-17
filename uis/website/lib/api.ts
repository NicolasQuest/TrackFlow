import type { ServiceResponse, StatsResponse } from "./models";

/**
 * Hace un `GET` a la API y devuelve el JSON tipado.
 *
 * Centraliza lo que se repetiría en cada endpoint: la URL base, la
 * comprobación del estado y la conversión a JSON.
 *
 * @param path Ruta de la API, con su query string si la lleva.
 * @param revalidate Segundos que Next conserva la respuesta en su caché antes de
 *   volver a pedirla. Si no se indica, no se cachea (`no-store`).
 * @returns El cuerpo de la respuesta, ya convertido a `T`.
 * @throws Error si la API responde con un estado distinto de 2xx.
 */
async function apiGet<T>(path: string, revalidate?: number): Promise<T> {
  const res = await fetch(
    `${process.env.API_URL}${path}`,
    revalidate ? { next: { revalidate } } : { cache: "no-store" },
  );
  if (!res.ok) {
    throw new Error(`Error ${res.status} al pedir ${path}`);
  }
  return res.json();
}

/**
 * Pide a la API el catálogo de servicios (`GET /services`, público).
 *
 * Se cachea en Next 1 hora (el catálogo casi no cambia; FastAPI lo cachea otro tanto).
 *
 * @returns Los servicios ordenados, tal como los devuelve la API.
 */
export const fetchServices = async () => await apiGet<ServiceResponse[]>("/services", 3600);

/**
 * Pide a la API las cifras globales de TrackFlow (`GET /stats`, público).
 *
 * Se cachea en Next 5 minutos, igual que el TTL de FastAPI para `/stats`.
 *
 * @returns Totales de envíos, entregas a tiempo, marcas, transportistas y países.
 */
export const fetchStats = async () => await apiGet<StatsResponse>("/stats", 300);