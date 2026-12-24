import { captureError } from "@/services/captureError";

// Next ejecuta este archivo una vez por carga, antes de arrancar React.
// Aquí se recogen los errores que nadie captura; los de pintado van en `error.tsx`.
window.addEventListener("error", (event) => void captureError(event.error ?? event.message));
window.addEventListener("unhandledrejection", (event) => void captureError(event.reason));
