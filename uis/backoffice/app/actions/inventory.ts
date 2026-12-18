'use server'

import { createInboundOrder, createOutboundOrder } from "@/lib/api";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";

/** Estado que devuelven las acciones de órdenes al formulario: el motivo del error o los datos de la orden creada. */
type OrderState = { error?: string, sku?: string, warehouse?: string, quantity?: number, newQuantity?: number, thresholdTriggered?: boolean };

/**
 * Crea una orden de entrada: suma unidades al stock de un SKU en un almacén
 * (`POST /inbound-orders`).
 *
 * Es una Server Action pensada para `useActionState`. Valida los campos del
 * formulario, llama a la API y, si la orden se crea, revalida `/inventory`
 * para que la tabla muestre el stock nuevo. Si la API la rechaza, devuelve su
 * mensaje; ante un fallo inesperado, un mensaje genérico.
 *
 * @param _prev Estado de la ejecución anterior (no se usa).
 * @param formData Campos `sku`, `warehouse` (código) y `quantity` del formulario.
 * @returns La respuesta de la API con la orden creada, o `{ error }`.
 */
export async function createInbound(_prev: OrderState , formData: FormData): Promise<OrderState> {

    const sku = formData.get("sku");
    const warehouse = formData.get("warehouse");
    const quantity =  Number(formData.get("quantity"));
   
    if (typeof sku != "string" || typeof warehouse != "string" || !Number.isInteger(quantity)) {
        return {error: "Datos inválidos"};
    }
    const order = {
        "sku": sku,
        "warehouse":warehouse,
        "quantity": quantity,
    }

    try {
        const response = await createInboundOrder(order)

        if (!response.ok) {
            return { error: response.error}
        }
        revalidatePath("/inventory")
        return response.data;
    } catch (e) {
        unstable_rethrow(e)
        return { error: "No se pudo crear la orden. Inténtalo nuevamente." }
    }
}

/**
 * Crea una orden de salida: resta unidades al stock de un SKU en un almacén
 * (`POST /outbound-orders`).
 *
 * Igual que `createInbound`, es una Server Action para `useActionState` que
 * valida el formulario, llama a la API y revalida `/inventory`. La API la
 * rechaza con un 409 si no hay stock suficiente (el mensaje incluye el stock
 * disponible), y la respuesta de éxito indica además si la salida dejó el
 * stock por debajo del mínimo (`threshold_triggered`).
 *
 * @param _prev Estado de la ejecución anterior (no se usa).
 * @param formData Campos `sku`, `warehouse` (código) y `quantity` del formulario.
 * @returns La respuesta de la API con la orden creada, o `{ error }`.
 */
export async function createOutbound(_prev: OrderState , formData: FormData): Promise<OrderState> {

    const sku = formData.get("sku");
    const warehouse = formData.get("warehouse");
    const quantity =  Number(formData.get("quantity"));
   
    if (typeof sku != "string" || typeof warehouse != "string" || !Number.isInteger(quantity)) {
        return {error: "Datos inválidos"};
    }
    const order = {
        "sku": sku,
        "warehouse":warehouse,
        "quantity": quantity,
    }

    try {
        const response = await createOutboundOrder(order)

        if (!response.ok) {
            return { error: response.error}
        }
        revalidatePath("/inventory")
        return response.data;
    } catch (e) {
        unstable_rethrow(e)
        return { error: "No se pudo crear la orden. Inténtalo nuevamente." }
    }
}