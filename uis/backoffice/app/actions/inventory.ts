'use server'

import { createInboundOrder, createInventoryCount, createOutboundOrder, editStock } from "@/lib/api";
import type { InventoryCountResponse, OutboundOrderResponse } from "@/lib/models";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";

/**
 * Estado que devuelve `createOrder` al formulario.
 *
 * Si falla trae `error` y los valores que escribió el usuario (`type`, `sku`,
 * `warehouse` y `quantity`, como texto) para que el formulario los conserve; si
 * la rechazó la API, también `status`, `code` y `availableQuantity`. Si la orden
 * se crea trae su id y el stock resultante y no repite los campos, así que el
 * formulario se vacía.
 */
export type OrderState = { error?: string, type?: string, sku?: string, warehouse?: string, quantity?: string, newQuantity?: number, thresholdTriggered?: boolean, orderId?: number, minStock?: number, status?: number, code?: string, availableQuantity?: number};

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
            return { 
                error: response.error, 
                status: response.status,
                code: response.code,
                availableQuantity: response.availableQuantity,
                ...values, 
            }
        }
        revalidatePath("/inventory")
        // `thresholdTriggered` solo lo devuelve la API en las salidas
        const { newQuantity, thresholdTriggered, id: orderId, minStock } = response.data as Partial<OutboundOrderResponse>;
        return { newQuantity, thresholdTriggered, orderId,  minStock  };
    } catch (e) {
        unstable_rethrow(e)
        return { error: "No se pudo crear la orden. Inténtalo nuevamente.", ...values }
    }
}

/**
 * Estado que devuelve `createCount` al formulario.
 *
 * Si falla trae `error` y los valores que escribió el usuario (`sku`,
 * `warehouse` y `countedQuantity`, como texto) para que el formulario los
 * conserve. Si el conteo se guarda trae `result` y no repite los campos, así
 * que el formulario se vacía.
 */
export type CountState = { error?: string, sku?: string, warehouse?: string, countedQuantity?: string, result?: InventoryCountResponse };

/**
 * Registra un conteo físico con los campos del formulario.
 *
 * Es la acción que usa `useActionState` en `CountForm`. Lee y valida `sku`,
 * `warehouse` y `countedQuantity` (entero, puede ser 0) y llama a
 * `POST /inventory/counts`, que compara lo contado con el stock del sistema.
 * El conteo no cambia el stock, así que no revalida ninguna página.
 *
 * Si la API lo rechaza devuelve su mensaje; ante un fallo inesperado, uno
 * genérico. En los errores devuelve también los valores del formulario.
 *
 * @param _prev Estado de la ejecución anterior (no se usa).
 * @param formData Campos `sku`, `warehouse` (código) y `countedQuantity` del formulario.
 * @returns `{ result }` con el conteo guardado, o `{ error }` con los valores del formulario.
 */
export async function createCount(_prev: CountState, formData: FormData): Promise<CountState> {

    const values = {
        sku: toText(formData.get("sku")),
        warehouse: toText(formData.get("warehouse")),
        countedQuantity: toText(formData.get("countedQuantity")),
    };
    const { sku, warehouse } = values;
    const countedQuantity = Number(values.countedQuantity);

    if (
        sku === "" ||
        warehouse === "" ||
        values.countedQuantity === "" ||
        !Number.isInteger(countedQuantity)
    ) {
        return { error: "Datos inválidos", ...values };
    }

    try {
        const response = await createInventoryCount({ sku, warehouse, countedQuantity });

        if (!response.ok) {
            return { error: response.error, ...values };
        }
        return { result: response.data };
    } catch (e) {
        unstable_rethrow(e);
        return { error: "No se pudo registrar el conteo. Inténtalo nuevamente.", ...values };
    }
}

/** Estado que devuelve `updateStock`: el error y si fue el rechazo (409) de la edición directa. */
export type StockEditState = { error?: string, rejected?: boolean };

/**
 * Intenta editar el stock de un producto con los campos del formulario.
 *
 * La API rechaza siempre la edición directa con un 409. `rejected` distingue
 * ese rechazo de otros fallos (datos inválidos, SKU inexistente, servidor caído).
 *
 * @param _prev Estado de la ejecución anterior (no se usa).
 * @param formData Campos `sku`, `warehouse` (código) y `quantity` del formulario.
 * @returns `{ error, rejected }` con el motivo.
 */
export async function updateStock(_prev: StockEditState, formData: FormData): Promise<StockEditState> {
    const sku = toText(formData.get("sku"));
    const warehouse = toText(formData.get("warehouse"));
    const quantityText = toText(formData.get("quantity"));
    const quantity = Number(quantityText);

    if (sku === "" || warehouse === "" || quantityText === "" || !Number.isInteger(quantity)) {
        return { error: "Datos inválidos" };
    }

    try {
        const response = await editStock(sku, warehouse, quantity);

        if (!response.ok) {
            return { error: response.error, rejected: response.status === 409 };
        }
        return {};
    } catch (e) {
        unstable_rethrow(e);
        return { error: "No se pudo editar el stock. Inténtalo nuevamente." };
    }
}
