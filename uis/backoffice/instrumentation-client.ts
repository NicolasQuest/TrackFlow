import { captureError } from "@/services/captureError";

window.addEventListener("error", (event) => void captureError(event.error ?? event.message));
window.addEventListener("unhandledrejection", (event) => void captureError(event.reason));