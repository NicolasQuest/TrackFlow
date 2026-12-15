import type { ServiceResponse } from "./models";

/**
 * Hace un `GET` a la API y devuelve el JSON tipado.
 *
 * Centraliza lo que se repetiría en cada endpoint: la URL base, la
 * comprobación del estado y la conversión a JSON.
 *
 * @param path Ruta de la API, con su query string si la lleva.
 * @returns El cuerpo de la respuesta, ya convertido a `T`.
 * @throws Error si la API responde con un estado distinto de 2xx.
 */
async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}`);
  if (!res.ok) {
    throw new Error(`Error ${res.status} al pedir ${path}`);
  }
  return res.json();
}

/**
 * Pide a la API el catálogo de servicios (`GET /services`, público).
 *
 * @returns Los servicios ordenados, tal como los devuelve la API.
 */
export const fetchServices = () => apiGet<ServiceResponse[]>("/services");
