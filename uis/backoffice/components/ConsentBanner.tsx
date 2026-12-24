"use client";

import { getConsent, saveConsent, type Consent } from "@/services/guardrail";
import { useState, useSyncExternalStore } from "react";

/** La cookie no avisa cuando cambia, así que no hay nada a lo que suscribirse. */
const noSubscription = () => () => {};

/** Mismo estilo para aceptar y rechazar: ninguna opción destaca. */
const BUTTON =
  "flex-1 cursor-pointer rounded-lg border border-ink/20 px-4 py-2 text-sm font-medium text-ink hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-accent";

/**
 * Aviso para aceptar o rechazar la telemetría.
 *
 * Sale mientras no haya respuesta. Después queda el botón "Privacidad", para
 * poder cambiarla. No bloquea la página: sin respuesta no se envía nada.
 */
export default function ConsentBanner() {
  // En el servidor no hay `document`: `undefined` hasta que la página se activa en el navegador
  const consent = useSyncExternalStore(noSubscription, getConsent, () => undefined);
  const [open, setOpen] = useState<boolean | null>(null);

  if (consent === undefined) return null;

  const answer = (value: Consent) => {
    saveConsent(value);
    setOpen(false);
  };

  if (!(open ?? consent === null)) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-2 right-2 z-40 cursor-pointer rounded border border-ink/10 bg-white px-2 py-1 text-xs text-ink/70 focus-visible:outline-2 focus-visible:outline-accent"
      >
        Privacidad
      </button>
    );
  }

  return (
    <section
      aria-labelledby="consent-title"
      className="fixed inset-x-4 bottom-4 z-40 rounded-2xl border border-ink/10 bg-white p-6 text-ink shadow-lg sm:left-auto sm:w-96"
    >
      <h2 id="consent-title" className="font-serif text-xl">
        ¿Nos dejas medir el uso?
      </h2>
      <p className="mt-2 text-sm text-ink/70">
        Registramos páginas visitadas, accesos, operaciones de inventario, errores y tiempos de
        carga, asociados a tu id interno. No enviamos tu nombre, email ni contraseña.
      </p>
      {consent && (
        <p className="mt-2 text-sm text-ink/70">
          Ahora mismo: {consent === "granted" ? "aceptado" : "rechazado"}.
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => answer("denied")} className={BUTTON}>
          Rechazar
        </button>
        <button type="button" onClick={() => answer("granted")} className={BUTTON}>
          Aceptar
        </button>
      </div>
    </section>
  );
}
