import type { SessionInfo, TelemetryEvent } from "@/lib/models";

const ENDPOINT = process.env.NEXT_PUBLIC_TELEMETRY_ENDPOINT;
const MAX_BATCH_SIZE = 20;
const FLUSH_INTERVAL_MS = 10_000;
let timer: ReturnType<typeof setTimeout> | undefined;
const SCHEMA_VERSION = "1.0.0";
const queue: TelemetryEvent[] = []
const MAX_RETRIES = 3; 
let session : SessionInfo | null = null;

export function setTelemetrySession(info: SessionInfo | null): void {
    session = info;
}

export function getClientId(): number | null {
    return session?.clientId ?? null;
}

export function track(eventType: string, properties: Record<string, unknown>): void {
    const event: TelemetryEvent = {
        eventId: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        sessionId: session?.sessionId ?? "anonymous",
        userId: session?.userId ?? null,
        event_type: eventType,
        schemaVersion: SCHEMA_VERSION,
        requestId: crypto.randomUUID(),
        properties,
    }

    queue.push(event);
    if (queue.length >= MAX_BATCH_SIZE) {
        flush();
    } else if (!timer) {
        timer = setTimeout(flush, FLUSH_INTERVAL_MS);
    }
}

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

function flush(): void {
    clearTimeout(timer);
    timer = undefined;
    const events = queue.splice(0, MAX_BATCH_SIZE);
    
    if (events.length <= 0) return;
    void sendBatch(events);
}

const waiting = new Set<TelemetryEvent[]>();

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