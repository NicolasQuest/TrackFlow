import { unstable_rethrow } from "next/navigation";
import InventorySection from "@/components/InventorySection";
import { fetchInventory } from "@/lib/api";
import type { InventoryItem } from "@/lib/models";

/**
 * Pide en el servidor el stock de la marca y se lo pasa por props a
 * `InventorySection`.
 *
 * Si la petición falla pasa `null` (la sección muestra el aviso de error); si
 * la marca no tiene inventario, pasa una lista vacía.
 */
export default async function InventoryData() {
  let data: InventoryItem[] | null;

  try {
    data = await fetchInventory();
  } catch (e) {
    unstable_rethrow(e);
    data = null;
  }

  return <InventorySection data={data} />;
}
