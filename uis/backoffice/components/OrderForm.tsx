'use client'

import { createOrder, type OrderState } from "@/app/actions/inventory";
import Card from "@/components/Card";
import type { InventoryItem, WarehouseItem } from "@/lib/models";
import { getClientId, track } from "@/services/telemetry";
import { useActionState } from "react";

/** Clases de los controles del formulario (las mismas que el filtro de Inventario). */
const CONTROL_CLASSES =
  "w-full rounded-lg border border-ink/10 bg-white px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-accent";

/** Propiedades del formulario de órdenes. */
type OrderFormProps = {
  /** Almacenes para el desplegable; `null` si la petición falló. */
  warehouses: WarehouseItem[] | null;
  /** Filas del inventario, de donde salen los SKU; `null` si la petición falló. */
  skus: InventoryItem[] | null;
};

/**
 * Formulario para registrar una orden de entrada o de salida de stock.
 *
 * Es un Client Component porque usa `useActionState`: envía los campos a la
 * Server Action `createOrder` (que elige entre entrada y salida según `type`),
 * deshabilita el botón mientras se envía y muestra el error de la API o el
 * stock resultante, con un aviso si la salida dejó el stock bajo el mínimo.
 *
 * No pide datos: recibe por props los almacenes y las filas del inventario,
 * de las que saca los SKU sin repetir. Los `name` de los campos (`type`,
 * `sku`, `warehouse`, `quantity`) son los que lee la acción.
 */
export default function OrderForm({ warehouses, skus }: OrderFormProps) {
  /** Registra la orden creada (y si cruzó el stock mínimo) o el rechazo de la API. */
  const trackOrder = (formData: FormData, result: OrderState) => {
      const sku = String(formData.get("sku"));
      const item = skus?.find((s) => s.sku === sku);
      if (!item) return;

      const base = {
        warehouse: formData.get("warehouse"),
        client_id: getClientId(),
        product_id: sku,
        product_category: item.category,
        quantity: Number(formData.get("quantity")),
      }

      if (result.status && [404, 409, 422].includes(result.status)) {
        track("order_rejected", {
          ...base,
          order_type: formData.get("type"),
          reason: result.code ?? "invalid_data",
          status_code: result.status,
          available_quantity: result.availableQuantity,
        });
        return;
      }

        const name = formData.get("type")  === 'inbound' ? 'inbound_order_created' : 'outbound_order_created'
      if (result.orderId === undefined) return;
      track(name, {...base, order_id: result.orderId})

      if (result.thresholdTriggered) {
        track("stock_threshold_triggered", {
          ...base,
          new_quantity: result.newQuantity,
          min_stock: result.minStock
        })
      }
    }

    const [state, formAction, pending] = useActionState(
      async (prev: OrderState, formData: FormData) => {
        const next = await createOrder(prev, formData);
        trackOrder(formData, next);
        return next;
      },
      {},
    );
    const skusReduced = [...new Map(skus?.map((s) => [s.sku, s.name]))]
  return (
    <Card id="inventory-order">
      <h2 className="font-serif text-2xl text-ink">Registrar movimiento</h2>
      <p className="mt-1 text-sm text-ink/70">
        Una entrada suma unidades al stock de un almacén; una salida las resta.
      </p>

      <form className="mt-4 flex flex-col gap-4" action={formAction}>
        <fieldset className="flex gap-6">
          <legend className="mb-2 text-sm text-ink/70">Tipo de movimiento</legend>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
            <input type="radio" name="type" value="inbound" defaultChecked={state.type !== "outbound"} />
            Entrada
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
            <input type="radio" name="type" value="outbound" defaultChecked={state.type === "outbound"} />
            Salida
          </label>
        </fieldset>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="order-sku" className="text-sm text-ink/70">
              SKU
            </label>
            <select id="order-sku" name="sku" key={state.sku} defaultValue={state.sku} required className={CONTROL_CLASSES}>
              <option value="">Selecciona un SKU</option>
              {skusReduced.map(([sku, name]) => 
                <option key={sku} value={sku}>
                  {sku} · {name}
                </option>
              )}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="order-warehouse" className="text-sm text-ink/70">
              Almacén
            </label>
            <select
              id="order-warehouse"
              name="warehouse"
              key={state.warehouse}
              defaultValue={state.warehouse}
              required
              className={CONTROL_CLASSES}
            >
              <option value="">Selecciona un almacén</option>
              {warehouses?.map(({code, name}) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="order-quantity" className="text-sm text-ink/70">
              Cantidad
            </label>
            <input
              id="order-quantity"
              name="quantity"
              defaultValue={state.quantity}
              type="number"
              min={1}
              max={100}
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

        {state.newQuantity !== undefined && (
          <p role="status" className="text-sm text-ink/70">
            Stock actualizado: {state.newQuantity} unidades.
            {state.thresholdTriggered && " El stock ha quedado por debajo del mínimo."}
          </p>
        )}
        <div>
          <button
            type="submit"
            className="cursor-pointer rounded bg-accent px-4 py-3 text-base font-medium text-accent-foreground disabled:cursor-not-allowed disabled:opacity-50"
            disabled={ pending }
          >
            {pending ? "Registrando…" : "Registrar"}
          </button>
        </div>
      </form>
    </Card>
  );
}
