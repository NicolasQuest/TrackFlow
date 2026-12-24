"use client";

import { updateStock, type StockEditState } from "@/app/actions/inventory";
import type { InventoryItem } from "@/lib/models";
import { getClientId, track } from "@/services/telemetry";
import { useActionState } from "react";

/**
 * Control para intentar editar el stock de una fila del inventario.
 *
 * La API rechaza siempre la edición directa (409): el stock solo cambia con
 * órdenes. Muestra el motivo y registra `direct_stock_edit_rejected` con la
 * cantidad que se intentó fijar. Los demás errores no generan el evento.
 */
export default function StockEditForm({ item }: { item: InventoryItem }) {
  const [state, formAction, pending] = useActionState(
    async (prev: StockEditState, formData: FormData) => {
      const next = await updateStock(prev, formData);
      if (next.rejected) {
        track("direct_stock_edit_rejected", {
          warehouse: item.warehouse,
          client_id: getClientId(),
          product_id: item.sku,
          product_category: item.category,
          quantity: Number(formData.get("quantity")),
        });
      }
      return next;
    },
    {},
  );

  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <input type="hidden" name="sku" value={item.sku} />
      <input type="hidden" name="warehouse" value={item.warehouse} />
      <div className="flex items-center gap-2">
        {/* `key`: vuelve a crear el campo cuando una orden cambia el stock */}
        <input
          key={item.quantity}
          type="number"
          name="quantity"
          step={1}
          min={-100000}
          max={100000}
          defaultValue={item.quantity}
          required
          aria-label={`Nuevo stock de ${item.sku} en ${item.warehouseName}`}
          className="w-20 rounded-lg border border-ink/10 bg-white px-2 py-1 text-right text-sm text-ink focus-visible:outline-2 focus-visible:outline-accent"
        />
        <button
          type="submit"
          disabled={pending}
          aria-label={`Guardar stock de ${item.sku} en ${item.warehouseName}`}
          className="cursor-pointer text-sm text-ink underline focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-50"
        >
          {pending ? "Guardando…" : "Guardar"}
        </button>
      </div>
      {state.error && (
        <p role="alert" className="max-w-56 text-right text-xs text-red-900">
          {state.error}
        </p>
      )}
    </form>
  );
}
