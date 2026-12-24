"use client";

import { useMemo, useState } from "react";
import Card from "@/components/Card";
import StockEditForm from "@/components/StockEditForm";
import type { InventoryItem } from "@/lib/models";

/** Clases del desplegable del filtro (las mismas que los controles de Envíos). */
const CONTROL_CLASSES =
  "w-full rounded-lg border border-ink/10 bg-white px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-accent";

/** Lista vacía estable, para que las dependencias de `useMemo` no cambien en cada render. */
const NO_ROWS: readonly InventoryItem[] = [];

/** Propiedades de la sección de inventario. */
type InventorySectionProps = {
  /**
   * Stock pedido en el servidor por `InventoryData`; `null` si la petición
   * falló. Si se omite, se trata como un inventario vacío.
   */
  data?: InventoryItem[] | null;
};

/**
 * Tarjeta de inventario: filtro por almacén y tabla de stock.
 *
 * Es un Client Component porque guarda el estado del filtro. No pide datos:
 * los recibe por props de `InventoryData` (Server Component). Los almacenes
 * del filtro salen de las propias filas. Una fila está "bajo mínimo" cuando
 * `quantity < minStock`.
 */
export default function InventorySection({ data }: InventorySectionProps) {
  const [warehouse, setWarehouse] = useState("");

  const rows = data ?? NO_ROWS;
  const warehouseOptions = useMemo(() => {
    return [...new Map(rows.map((item) =>  [item.warehouse, item.warehouseName]))]
  },[rows])
  
  const visible = useMemo(() => {
    return rows.filter((item) =>  warehouse === "" || item.warehouse === warehouse)
  },[warehouse, rows])

  return (
    <Card id="inventory">
      <h2 className="font-serif text-2xl text-ink">Inventario</h2>

      {data === null ? (
        <p role="alert" className="mt-4 text-sm text-ink/70">
          No se pudo cargar el inventario. Inténtalo de nuevo más tarde.
        </p>
      ) : rows.length === 0 ? (
        <p className="mt-4 text-sm text-ink/70">
          Todavía no hay productos en el inventario.
        </p>
      ) : (
        <>
          <div className="mt-4 md:w-56">
            <label htmlFor="inventory-warehouse" className="sr-only">
              Filtrar por almacén
            </label>
            <select
              id="inventory-warehouse"
              value={warehouse}
              onChange={(e) => setWarehouse(e.target.value)}
              className={CONTROL_CLASSES}
            >
              <option value="">Todos los almacenes</option>
              {warehouseOptions.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <p className="mt-4 text-sm text-ink/70" aria-live="polite">
            Mostrando {visible.length} de {rows.length} filas.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left md:min-w-[640px] text-sm text-ink">
              <thead>
                <tr className="border-b border-ink/10 text-ink/70">
                  <th scope="col" className="py-2 pr-4 font-medium">SKU</th>
                  <th scope="col" className="hidden py-2 pr-4 font-medium md:table-cell">Producto</th>
                  <th scope="col" className="hidden py-2 pr-4 font-medium md:table-cell">Categoría</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Almacén</th>
                  <th scope="col" className="py-2 pr-4 text-right font-medium">Cantidad</th>
                  <th scope="col" className="py-2 text-right font-medium">Mínimo</th>
                  <th scope="col" className="py-2 pl-4 text-right font-medium">Editar stock</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => {
                  const low = item.quantity < item.minStock;
                  return (
                    <tr key={`${item.sku}-${item.warehouse}`} className="border-b border-ink/5 last:border-0">
                      <td className="py-3 pr-4 font-medium">
                        {item.sku}
                        <span className="block text-xs font-normal text-ink/70 md:hidden">
                          {item.name}
                        </span>
                      </td>
                      <td className="hidden py-3 pr-4 md:table-cell">{item.name}</td>
                      <td className="hidden py-3 pr-4 md:table-cell">{item.category}</td>
                      <td className="py-3 pr-4">{item.warehouseName}</td>
                      <td className="py-3 pr-4 text-right">
                        <span
                          className={
                            low
                              ? "rounded-full bg-red-100 px-3 py-1 text-xs font-medium text-red-900"
                              : undefined
                          }
                        >
                          {item.quantity}
                          {low && <span className="sr-only"> (bajo mínimo)</span>}
                        </span>
                      </td>
                      <td className="py-3 text-right">{item.minStock}</td>
                      <td className="py-3 pl-4">
                        <StockEditForm item={item} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}
