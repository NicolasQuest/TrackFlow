'use client'

import { createCount, type CountState } from "@/app/actions/inventory";
import Card from "@/components/Card";
import type { InventoryItem, WarehouseItem } from "@/lib/models";
import { getClientId, track } from "@/services/telemetry";
import { useActionState } from "react";

/** Clases de los controles del formulario (las mismas que el filtro de Inventario). */
const CONTROL_CLASSES =
  "w-full rounded-lg border border-ink/10 bg-white px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-accent";

/** Propiedades del formulario de conteos. */
type CountFormProps = {
  /** Almacenes para el desplegable; `null` si la petición falló. */
  warehouses: WarehouseItem[] | null;
  /** Filas del inventario, de donde salen los SKU; `null` si la petición falló. */
  skus: InventoryItem[] | null;
};

/**
 * Formulario para registrar un conteo físico de un SKU en un almacén.
 *
 * Es un Client Component porque usa `useActionState`: envía los campos a la
 * Server Action `createCount`, deshabilita el botón mientras se envía y muestra
 * el error de la API o el resultado del conteo (sin diferencias, o cuántas
 * unidades sobran o faltan respecto al sistema). Un conteo no cambia el stock.
 *
 * No pide datos: recibe por props los almacenes y las filas del inventario,
 * de las que saca los SKU sin repetir. Los `name` de los campos (`sku`,
 * `warehouse`, `countedQuantity`) son los que lee la acción.
 */
export default function CountForm({ warehouses, skus }: CountFormProps) {
  /** Registra el conteo guardado y, si no cuadra, la discrepancia. */
  const trackCount = (state: CountState) => {
      const count = state.result;
      if (!count) return;

      const item = skus?.find((s) => s.sku === count.sku);
      if (!item) return;

      const base = {
        warehouse: count.warehouse,
        client_id: getClientId(),
        product_id: count.sku,
        product_category: item.category,
        quantity: count.difference,
        count_id: count.id,
        expected_quantity: count.expectedQuantity,
        counted_quantity: count.countedQuantity,
      };

      track('inventory_count_registered', {...base, discrepancy: count.discrepancy});
  
      if (count.discrepancy){
        track('inventory_discrepancy_detected', {...base});
      };
    }



  const [state, formAction, pending] = useActionState(
    async (prev: CountState, formData: FormData) => {
      const next = await createCount(prev, formData);
      trackCount(next);
      return next;
    }, {}
  );
  const skusReduced = [...new Map(skus?.map((s) => [s.sku, s.name]))];
  const result = state.result;
  return (
    <Card id="inventory-count">
      <h2 className="font-serif text-2xl text-ink">Registrar conteo</h2>
      <p className="mt-1 text-sm text-ink/70">
        Compara las unidades contadas en un almacén con las que figuran en el sistema. No modifica el stock.
      </p>

      <form className="mt-4 flex flex-col gap-4" action={formAction}>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="count-sku" className="text-sm text-ink/70">
              SKU
            </label>
            <select id="count-sku" name="sku" key={state.sku} defaultValue={state.sku} required className={CONTROL_CLASSES}>
              <option value="">Selecciona un SKU</option>
              {skusReduced.map(([sku, name]) => (
                <option key={sku} value={sku}>
                  {sku} · {name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="count-warehouse" className="text-sm text-ink/70">
              Almacén
            </label>
            <select
              id="count-warehouse"
              name="warehouse"
              key={state.warehouse}
              defaultValue={state.warehouse}
              required
              className={CONTROL_CLASSES}
            >
              <option value="">Selecciona un almacén</option>
              {warehouses?.map(({ code, name }) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="count-quantity" className="text-sm text-ink/70">
              Unidades contadas
            </label>
            <input
              id="count-quantity"
              name="countedQuantity"
              defaultValue={state.countedQuantity}
              type="number"
              min={0}
              max={100000}
              step={1}
              required
              className={CONTROL_CLASSES}
            />
          </div>
        </div>

        {state.error && (
          <p role="alert" className="text-sm text-ink/70">
            {state.error}
          </p>
        )}

        {result && (
          <p role="status" className="text-sm text-ink/70">
            {result.discrepancy
              ? `Discrepancia: ${result.difference > 0 ? "sobran" : "faltan"} ${Math.abs(result.difference)} unidades (sistema: ${result.expectedQuantity}, contadas: ${result.countedQuantity}).`
              : `Sin diferencias: el sistema y el conteo coinciden (${result.expectedQuantity} unidades).`}
          </p>
        )}

        <div>
          <button
            type="submit"
            className="cursor-pointer rounded bg-accent px-4 py-3 text-base font-medium text-accent-foreground disabled:cursor-not-allowed disabled:opacity-50"
            disabled={pending}
          >
            {pending ? "Registrando…" : "Registrar conteo"}
          </button>
        </div>
      </form>
    </Card>
  );
}
