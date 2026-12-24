import { getClientId, track } from "@/services/telemetry";

/** Tiempo mínimo entre dos envíos del mismo error. */
const REPEAT_MS = 60_000;
/** Máximo de errores que se envían hasta recargar la página. */
const MAX_PER_SESSION = 20;
/** Huella de cada error y cuándo se envió por última vez. */
const lastSent = new Map<string, number>();
let total = 0;

/** Quita parámetros de URL, emails y números largos (teléfonos), y recorta a 300 caracteres. */
const cleanMessage = (message: string) =>
  message
    .replace(/\?[^\s"')]*/g, "")
    .replace(/[^\s@]+@[^\s@]+/g, "[email]")
    .replace(/\+?\d[\d\s.-]{7,}\d/g, "[number]")
    .slice(0, 300);

/** Huella SHA-256 de un texto, en hexadecimal. */
async function hash(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Registra un error no controlado como `frontend_error_captured`.
 *
 * Limpia el mensaje y no envía la traza, solo una huella para agrupar los
 * repetidos. Frena los que se repiten en menos de 60 s y los que pasan de 20.
 *
 * @param error Lo que se lanzó; puede no ser un `Error`.
 */
export async function captureError(error: unknown): Promise<void> {
    const err = error instanceof Error ? error : new Error(String(error));
    const message = cleanMessage(err.message);
    const fingerprint = await hash(`${err.name}|${message}|${err.stack?.split("\n")[1] ?? ""}`);

    const last = lastSent.get(fingerprint) ?? 0;
    if (total >= MAX_PER_SESSION || Date.now() - last < REPEAT_MS) return;
    lastSent.set(fingerprint, Date.now())    
    total++;

    track("frontend_error_captured", {
        error_name: err.name,
        message,
        fingerprint,
        path: window.location.pathname,
        client_id: getClientId(),
    });
}
