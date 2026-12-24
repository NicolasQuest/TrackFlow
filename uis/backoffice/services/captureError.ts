import { getClientId, track } from "@/services/telemetry";

const REPEAT_MS = 60_000;
const MAX_PER_SESSION = 20;
const lastSent = new Map<string, number>();
let total = 0;

const cleanMessage = (message: string) =>
  message
    .replace(/\?[^\s"')]*/g, "")
    .replace(/[^\s@]+@[^\s@]+/g, "[email]")
    .replace(/\+?\d[\d\s.-]{7,}\d/g, "[number]")
    .slice(0, 300);

async function hash(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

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