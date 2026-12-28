/** Propiedades comunes a todos los eventos de inventario. */
const STOCK = ["warehouse", "client_id", "product_id", "product_category", "quantity"];

/** Propiedades que puede llevar cada evento. Lo que no esté aquí no sale. */
const ALLOWED: Record<string, string[]> = {
  inbound_order_created: [...STOCK, "order_id"],
  outbound_order_created: [...STOCK, "order_id"],
  stock_threshold_triggered: [...STOCK, "new_quantity", "min_stock"],
  direct_stock_edit_rejected: STOCK,
  inventory_count_registered: [...STOCK, "count_id", "expected_quantity", "counted_quantity", "discrepancy"],
  inventory_discrepancy_detected: [...STOCK, "count_id", "expected_quantity", "counted_quantity"],
  order_rejected: [...STOCK, "order_type", "reason", "status_code", "available_quantity"],
  page_viewed: ["path", "section", "client_id"],
  page_load_recorded: ["path", "metric", "value", "client_id"],
  frontend_error_captured: ["error_name", "message", "fingerprint", "path", "client_id"],
  login_succeeded: ["client_id"],
  login_failed: ["reason", "username_hash"],
  session_expired: ["reason", "path"],
};

/** Eventos que se pueden muestrear. Los de negocio salen siempre. */
const SAMPLED = ["page_viewed", "page_load_recorded"];
/** Parte de las sesiones que se miden: 1 = todas, 0.5 = la mitad. */
const SAMPLE_RATE = 1;

/** Datos propios de un evento. */
type Properties = Record<string, unknown>;

/** Respuesta del usuario al aviso de telemetría. */
export type Consent = "granted" | "denied";

const CONSENT_COOKIE = "telemetry_consent";
const CONSENT_MAX_AGE = 60 * 60 * 24 * 180; // 6 meses

/** Respuesta guardada en la cookie, o `null` si aún no ha respondido. */
export function getConsent(): Consent | null {
  const cookies = document.cookie.split("; ");
  if (cookies.includes(`${CONSENT_COOKIE}=granted`)) return "granted";
  if (cookies.includes(`${CONSENT_COOKIE}=denied`)) return "denied";
  return null;
}

/** Guarda la respuesta durante 6 meses. */
export function saveConsent(value: Consent): void {
  document.cookie = `${CONSENT_COOKIE}=${value}; path=/; max-age=${CONSENT_MAX_AGE}; samesite=lax`;
}

/** Deja solo las propiedades permitidas; `null` si el evento no está en la lista. */
function pickAllowed(eventType: string, properties: Properties): Properties | null {
    const allowed = ALLOWED[eventType];
    if (!allowed) return null;

    return Object.fromEntries(
        Object.entries(properties).filter(([name]) => 
        allowed.includes(name)),
    );
}

/** Decide una vez por pestaña si se mide, para no dejar recorridos a medias. */
function isSampled(eventType: string): boolean {
  if (!SAMPLED.includes(eventType)) return true;

  let value = sessionStorage.getItem("telemetry_sampled");
  if (value === null) {
    value = String(Math.random() < SAMPLE_RATE);
    sessionStorage.setItem("telemetry_sampled", value);
  }
  return value === "true";
}

/**
 * Decide si un evento puede salir y con qué propiedades.
 *
 * No limpia textos: el único texto libre (`message`) ya llega limpio de `captureError`.
 *
 * @param eventType Nombre del evento.
 * @param properties Propiedades con las que se llamó a `track`.
 * @returns Solo las propiedades permitidas, o `null` si no se debe enviar.
 */
export function guardEvent(eventType: string, properties: Properties): Properties | null {
  if (getConsent() !== "granted") return null;
  if (!isSampled(eventType)) return null;
  return pickAllowed(eventType, properties);
}
