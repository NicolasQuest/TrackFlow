import { useApi } from "@/hooks/useApi";
import { fetchServices } from "@/lib/api";

/**
 * Pide el catálogo de servicios una sola vez, al montar el componente.
 *
 * Es un envoltorio de `useApi`: no depende de nada, así que la lista de
 * dependencias está vacía.
 *
 * @returns El dato (`ServiceResponse[]`), el error y si la petición está en curso.
 */
export const useServices = () => useApi(() => fetchServices(), []);
