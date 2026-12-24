import type { SessionInfo, TelemetryEvent } from "@/lib/models";
import { guardEvent } from "./guardrail";

const ENDPOINT = process.env.NEXT_PUBLIC_TELEMETRY_ENDPOINT;
const MAX_BATCH_SIZE = 20;
const FLUSH_INTERVAL_MS = 10_000;
let timer: ReturnType<typeof setTimeout> | undefined;
const SCHEMA_VERSION = "1.0.0";
const queue: TelemetryEvent[] = []
const MAX_RETRIES = 3; 
let session : SessionInfo | null = null;

/**
 * Guarda la sesión que se añade a cada evento.
 *
 * @param info Datos de la sesión, o `null` para olvidarla (al cerrar sesión).
 */
export function setTelemetrySession(info: SessionInfo | null): void {
    session = info;
}

/** Marca del usuario actual, o `null` si no hay sesión. */
export function getClientId(): number | null {
    return session?.clientId ?? null;
}

/**
 * Registra un evento de telemetría. Es la única forma de enviarlos.
 *
 * Primero pasa por `guardEvent`, que puede descartarlo o quitarle propiedades.
 * Después añade los campos comunes (ids, hora, sesión, usuario y versión) y lo pone en
 * la cola. La cola se envía al llegar a 20 eventos, a los 10 s del primero o al
 * ocultar la pestaña.
 *
 * @param eventType Nombre del evento, tal como está en `event-schemas.json`.
 * @param properties Datos propios del evento, en snake_case y sin datos personales.
 */
export function track(eventType: string, properties: Record<string, unknown>): void {
    const safe = guardEvent(eventType, properties);
    if (!safe) return;

    const event: TelemetryEvent = {
        eventId: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        sessionId: session?.sessionId ?? "anonymous",
        userId: session?.userId ?? null,
        event_type: eventType,
        schemaVersion: SCHEMA_VERSION,
        requestId: crypto.randomUUID(),
        properties: safe,
    }

    queue.push(event);
    if (queue.length >= MAX_BATCH_SIZE) {
        flush();
    } else if (!timer) {
        timer = setTimeout(flush, FLUSH_INTERVAL_MS);
    }
}

/**
 * Envía un lote. Si falla la red o el servidor (5xx), reintenta hasta 3 veces
 * (1, 2 y 4 s) y después lo descarta. Un 4xx no se reintenta: volvería a fallar.
 *
 * @param events Eventos del lote.
 * @param attempt Reintentos ya hechos.
 */
async function sendBatch(events: TelemetryEvent[], attempt = 0): Promise<void> {
    if (!ENDPOINT)return;
        try {
        const res = await fetch(ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ events }),
        });
        if (res.ok) return;
        if (res.status < 500) {
            console.warn(`Telemetría rechazada: ${res.status}`);
            return;
        }
    } catch {}

    if (attempt >= MAX_RETRIES) return;
    waiting.add(events);
    setTimeout(() => {
        if (waiting.delete(events)) void
        sendBatch(events, attempt + 1);
    }, 1000 * 2 ** attempt)
}

/** Saca un lote de la cola y lo envía. */
function flush(): void {
    clearTimeout(timer);
    timer = undefined;
    const events = queue.splice(0, MAX_BATCH_SIZE);
    
    if (events.length <= 0) return;
    void sendBatch(events);
}

/** Lotes que esperan un reintento; al ocultar la pestaña salen también. */
const waiting = new Set<TelemetryEvent[]>();

/**
 * Envía todo lo pendiente con `sendBeacon`, que sigue adelante aunque la página
 * se cierre. No permite reintentos.
 */
function flushWithBeacon(): void {
    clearTimeout(timer);
    timer = undefined;
    if (!ENDPOINT) return;

    const batches = [...waiting];
    waiting.clear();
    while ( queue.length > 0) 
    batches.push(queue.splice(0, MAX_BATCH_SIZE));

    for (const events of batches) {
        const body = new Blob([JSON.stringify({ events
        })], {type: "application/json"});
        navigator.sendBeacon(ENDPOINT, body);
    }
}

if (typeof window !== "undefined") {
    window.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") flushWithBeacon();
    })
}
