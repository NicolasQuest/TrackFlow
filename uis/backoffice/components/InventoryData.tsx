import { unstable_rethrow } from "next/navigation";
import InventorySection from "@/components/InventorySection";
import { fetchInventory, fetchWarehouses } from "@/lib/api";
import type { InventoryItem, WarehouseItem } from "@/lib/models";
import OrderForm from "@/components/OrderForm";
import CountForm from "@/components/CountForm";

/**
 * Pide en el servidor el stock de la marca y los almacenes, y los reparte por
 * props: el stock a `InventorySection` y, junto a los almacenes, a `OrderForm`
 * y a `CountForm`.
 *
 * Cada petición falla por separado: si falla, esa parte recibe `null` (la
 * tabla muestra el aviso de error y el formulario, un desplegable vacío); si la
 * marca no tiene inventario, el stock llega como lista vacía.
 */
export default async function InventoryData() {
  let inventoryData: InventoryItem[] | null;
  let warehouses: WarehouseItem[] | null;

  try {
    inventoryData = await fetchInventory();
  } catch (e) {
    unstable_rethrow(e);
    inventoryData = null;
  }

  try {
    warehouses = await fetchWarehouses();
  } catch (e) {
    unstable_rethrow(e);
    warehouses = null;
  }

  return (
    <>
      <InventorySection data={inventoryData} />
      <OrderForm warehouses={warehouses} skus= {inventoryData} />
      <CountForm warehouses={warehouses} skus={inventoryData} />
    </>
  )
}
