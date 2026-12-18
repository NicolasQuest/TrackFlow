'use server'

import { createInboundOrder, createOutboundOrder } from "@/lib/api";
import type { OutboundOrderResponse } from "@/lib/models";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";

/**
 * Estado que devuelve `createOrder` al formulario.
 *
 * Si falla trae `error` y los valores que escribió el usuario (`type`, `sku`,
 * `warehouse` y `quantity`, como texto) para que el formulario los conserve. Si
 * la orden se crea trae el stock resultante y no repite los campos, así que el
 * formulario se vacía.
 */
type OrderState = { error?: string, type?: string, sku?: string, warehouse?: string, quantity?: string, newQuantity?: number, thresholdTriggered?: boolean };

/** Devuelve el valor de un campo del formulario si es texto, o una cadena vacía. */
const toText = (value: FormDataEntryValue | null) => typeof value === "string" ? value : "";

/**
 * Crea una orden de entrada o de salida según el campo `type` del formulario.
 *
 * Es la acción que usa `useActionState` en `OrderForm`. Lee y valida los campos
 * (`type`, `sku`, `warehouse`, `quantity`), llama a la API que corresponda
 * (`POST /inbound-orders` suma unidades al stock; `POST /outbound-orders` las
 * resta) y, si la orden se crea, revalida `/inventory` para que la tabla
 * muestre el stock nuevo.
 *
 * Si la API la rechaza (por ejemplo, un 409 por falta de stock) devuelve su
 * mensaje; ante un fallo inesperado, un mensaje genérico. En los errores
 * devuelve también los valores del formulario, para que se conserven. En el
 * éxito devuelve solo el stock resultante y, en las salidas, si cruzó el
 * mínimo, así que el formulario se vacía.
 *
 * @param _prev Estado de la ejecución anterior (no se usa).
 * @param formData Campos `type`, `sku`, `warehouse` (código) y `quantity` del formulario.
 * @returns `{ newQuantity, thresholdTriggered }` si se creó la orden, o `{ error }` con los valores del formulario.
 */
export async function createOrder(_prev: OrderState, formData: FormData): Promise<OrderState> {

    const values = {
        type: toText(formData.get("type")),
        sku: toText(formData.get("sku")),
        warehouse: toText(formData.get("warehouse")),
        quantity: toText(formData.get("quantity")),
    };
    const { type, sku, warehouse } = values;
    const quantity = Number(values.quantity);

    if (
        (type !== "inbound" && type !== "outbound") ||
        sku === "" ||
        warehouse === "" ||
        values.quantity === "" ||
        !Number.isInteger(quantity)
    ) {
        return { error: "Datos inválidos", ...values };
    }
    const order = { sku, warehouse, quantity };
    const create = type === "inbound" ? createInboundOrder : createOutboundOrder;

    try {
        const response = await create(order)

        if (!response.ok) {
            return { error: response.error, ...values }
        }
        revalidatePath("/inventory")
        // `thresholdTriggered` solo lo devuelve la API en las salidas
        const { newQuantity, thresholdTriggered } = response.data as Partial<OutboundOrderResponse>;
        return { newQuantity, thresholdTriggered };
    } catch (e) {
        unstable_rethrow(e)
        return { error: "No se pudo crear la orden. Inténtalo nuevamente.", ...values }
    }
}
