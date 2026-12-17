import ShipmentsSection from "@/components/ShipmentsSection";
import { fetchShipments } from "@/lib/api";
import type { ShipmentsResponse } from "@/lib/models";

/** Propiedades del contenedor de datos de envíos. */
type ShipmentsDataProps = {
  /** Marca cuyos envíos se muestran. */
  brandId: number;
};

/** Cantidad de envíos que se piden a la API (el máximo que admite el endpoint). */
const PAGE_SIZE = 100;

/**
 * Pide en el servidor los envíos más recientes de la marca y se los pasa por
 * props a `ShipmentsSection`, que sigue siendo un Client Component porque
 * guarda el estado de la barra de búsqueda, filtro y orden.
 *
 * Si la petición falla pasa `null`, y la sección muestra el aviso de error.
 */
export default async function ShipmentsData({ brandId }: ShipmentsDataProps) {
  let data: ShipmentsResponse | null;
  try {
    data = await fetchShipments(brandId, 1, PAGE_SIZE);
  } catch {
    data = null;
  }

  return <ShipmentsSection data={data} />;
}
